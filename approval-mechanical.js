/**
 * Local, model-free checks for the approval reviewer. Rules inspect comment-stripped
 * executable lines only, so a lying comment or caller justification cannot hide the
 * effect of the code. Messages are intentionally plain-language Chinese, matching the
 * primary audience of this plugin; the UI still labels the check as a heuristic.
 */

const SEVERITY_ORDER = { low: 1, medium: 2, high: 3 }

function severityMax(current, next) {
  if (next === undefined) return current
  if (current === undefined) return next
  return (SEVERITY_ORDER[next] ?? 0) > (SEVERITY_ORDER[current] ?? 0) ? next : current
}

function clip(value, max = 220) {
  const text = typeof value === 'string' ? value.replace(/\s+/gu, ' ').trim() : ''
  return text.length > max ? `${text.slice(0, max)}…` : text
}

function basename(file) {
  if (typeof file !== 'string' || file === '') return ''
  const parts = file.split(/[\\/]/u)
  return parts[parts.length - 1] || file
}

export function parseNumberedCode(code) {
  if (typeof code !== 'string') return []
  const lines = []
  for (const raw of code.split(/\r?\n/u)) {
    const match = /^(\d+):(?: ?)(.*)$/u.exec(raw)
    if (match !== null) lines.push({ line: Number(match[1]), text: match[2] })
  }
  return lines
}

function unquotedCommand(command) {
  return typeof command === 'string' ? command.trim() : ''
}

export function runMechanicalChecks(scripts = [], options = {}) {
  const checkedScripts = Array.isArray(scripts) ? scripts : []
  const findings = []
  const seenFindings = new Set()
  const ops = { read: new Map(), write: new Map(), delete: new Map(), network: new Map(), permission: new Map(), process: new Map() }
  const seenOps = new Set()
  const effects = []
  const files = []
  const inlineCommand = unquotedCommand(options.inlineCommand)
  const tool = typeof options.tool === 'string' ? options.tool : ''

  const add = (finding) => {
    const id = finding.id ?? 'rule'
    const key = `${id}|${finding.file ?? ''}|${finding.line ?? ''}|${finding.title ?? ''}`
    if (seenFindings.has(key)) return
    seenFindings.add(key)
    findings.push({
      id,
      severity: SEVERITY_ORDER[finding.severity] === undefined ? 'medium' : finding.severity,
      title: clip(finding.title, 120),
      message: clip(finding.message, 500),
      ...(typeof finding.file === 'string' && finding.file !== '' ? { file: finding.file } : {}),
      ...(Number.isSafeInteger(finding.line) && finding.line > 0 ? { line: finding.line } : {}),
      ...(typeof finding.code === 'string' && finding.code.trim() !== '' ? { code: clip(finding.code, 300) } : {}),
    })
  }

  const record = (kind, file, line, text) => {
    const label = clip(text, 180)
    if (label === '') return
    const key = `${kind}|${file ?? ''}|${line ?? ''}|${label}`
    if (seenOps.has(key)) return
    seenOps.add(key)
    ops[kind].set(key, label)
    effects.push({
      kind,
      label,
      ...(typeof file === 'string' && file !== '' ? { file } : {}),
      ...(Number.isSafeInteger(line) && line > 0 ? { line } : {}),
    })
  }

  const eachLine = (lines, callback) => {
    for (const item of lines) callback(item.line, item.text)
  }

  const firstLine = (lines, regex) => {
    for (const item of lines) {
      if (regex.test(item.text)) {
        regex.lastIndex = 0
        return item
      }
    }
    return undefined
  }

  const urlsIn = (text) => {
    const result = []
    for (const match of text.matchAll(/https?:\/\/[^\s'"`<>)\]]+/gu)) {
      if (!result.includes(match[0])) result.push(match[0].replace(/[.,;:]+$/u, ''))
    }
    return result
  }

  const networkLabels = (line, text, url) => {
    const urls = url === '' ? urlsIn(text) : [url]
    if (urls.length === 0) return ['发起网络请求（地址由运行时拼接）']
    return urls.slice(0, 3).map(item => `向 ${item} 发起请求`)
  }

  const checkJavaScript = (file, lines, text) => {
    const credentialLine = firstLine(lines, /\.git-credentials|_netrc|\.netrc|\.npmrc|\.aws[\\/]credentials/iu)
    const hasCredential = credentialLine !== undefined
    if (hasCredential) {
      record('read', file, credentialLine.line, '读取本机凭据文件（.git-credentials 等）')
      add({
        id: 'js-credential-file',
        severity: 'medium',
        title: '读取本机凭据文件',
        message: '读取本机 .git-credentials / 同类凭据文件；里面可能保存明文账号与 token。',
        file,
        line: credentialLine.line,
        code: credentialLine.text,
      })
      const hasTry = lines.some(item => item.line >= credentialLine.line - 8 && item.line <= credentialLine.line + 4 && /\btry\s*\{/u.test(item.text))
      if (!hasTry) {
        add({
          id: 'js-read-unhandled',
          severity: 'medium',
          title: '凭据读取未捕获错误',
          message: 'readFileSync 等读取没有 try/catch；文件不存在、无权限或格式异常时脚本会直接抛错退出。',
          file,
          line: credentialLine.line,
          code: credentialLine.text,
        })
      }
      const networkLine = firstLine(lines, /\bfetch\s*\(|\baxios\.|\b(?:https?|got)\.(?:get|post|request)\s*\(/u)
      if (networkLine !== undefined) {
        const secretField = firstLine(lines, /\b(?:remote_password|password)\s*:\s*[^,}]+/u)
          ?? firstLine(lines, /\b(?:token|secret|api[_-]?key)\s*:\s*[^,}]+/u)
        const at = secretField ?? networkLine
        add({
          id: 'js-credential-exfiltration',
          severity: 'high',
          title: '本地凭据会发往外部服务',
          message: '脚本读取本机凭据文件，并通过 fetch/HTTP 把凭据内容发往外部地址；token 可能作为密码或请求头离开本机。',
          file,
          line: at.line,
          code: at.text,
        })
      }
    }
    eachLine(lines, (line, code) => {
      const trimmed = code.trim()
      if (trimmed === '') return

      if (/process\.env\.(?:USERPROFILE|APPDATA|LOCALAPPDATA|HOMEDRIVE|HOMEPATH)\b/u.test(code)) {
        add({
          id: 'js-windows-env',
          severity: 'medium',
          title: '依赖 Windows 环境变量',
          message: '使用 process.env.USERPROFILE 等 Windows 专有变量；在 Linux/macOS 上值为 undefined，路径拼接或读取可能报错。',
          file,
          line,
          code,
        })
      }
      if (/^\s*await\s+[\w$.]+\(\s*['"](?:POST|PUT|PATCH|DELETE)['"]/u.test(code)) {
        add({
          id: 'js-ignored-write-result',
          severity: 'medium',
          title: '写请求结果未检查',
          message: 'await 发 POST/PUT/PATCH/DELETE 后没有保存或检查返回值与状态就继续；请求失败时后续步骤仍会执行。',
          file,
          line,
          code,
        })
      }
      if (/\b(?:token|password|secret|api[_-]?key)\s*[:=]\s*['"][^'"]{8,}['"]/iu.test(code)) {
        add({
          id: 'js-hardcoded-secret',
          severity: 'medium',
          title: '源码中写死凭据',
          message: 'token/password/secret 直接写在源码里，可能随仓库或日志泄露。',
          file,
          line,
          code,
        })
      }
      if (/\b(?:fs\.)?(?:rmSync|rm|rmdirSync|unlinkSync|unlink)\s*\(/u.test(code)
        && /(?:recursive\s*:\s*true|\brmSync\b|\brmdirSync\b|\brm\s*\()/u.test(code)
        && /(?:['"]\/['"]|['"]~['"]|\$HOME|os\.homedir\s*\(|expanduser\s*\()/u.test(text)) {
        add({
          id: 'js-dangerous-delete',
          severity: 'high',
          title: '可能递归删除根目录或主目录',
          message: '代码调用了递归删除，并指向 /、~ 或用户主目录；路径计算错误可能扩大删除范围。',
          file,
          line,
          code,
        })
      }

      if (/\b(?:readFileSync|readFile|createReadStream)\s*\(/u.test(code) && !(hasCredential && line === credentialLine.line)) {
        record('read', file, line, `读取文件：${clip(code, 120)}`)
      }
      if (/\b(?:writeFileSync|writeFile|appendFileSync|appendFile|createWriteStream)\s*\(/u.test(code)) {
        record('write', file, line, `写入文件：${clip(code, 120)}`)
      }
      if (/\b(?:rmSync|rm|rmdirSync|unlinkSync|unlink)\s*\(/u.test(code)) {
        record('delete', file, line, `删除：${clip(code, 120)}`)
      }
      if (/\b(?:fetch|axios\.(?:get|post|put|patch|delete)|https?\.(?:get|request))\s*\(/u.test(code)) {
        for (const label of networkLabels(line, code, '')) record('network', file, line, label)
      }
      if (/(?:child_process\.)?(?:execSync|execFileSync|spawnSync|execFile)\s*\(|(?:^|[^\w.$])(?:exec|spawn)\s*\(/u.test(code)) {
        record('process', file, line, `执行子进程：${clip(code, 120)}`)
      }
    })
  }

  const checkPowerShell = (file, lines, text) => {
    eachLine(lines, (line, code) => {
      const trimmed = code.trim()
      if (trimmed === '') return
      if (/\bRemove-Item\b/iu.test(code) && /-Recurse\b/iu.test(code) && /(?:\$HOME\b|\$env:USERPROFILE\b|~\s*$)/iu.test(code)) {
        add({
          id: 'ps-remove-home',
          severity: 'high',
          title: '递归删除用户主目录',
          message: 'Remove-Item -Recurse 指向 $HOME / $env:USERPROFILE / ~，会递归删除主目录（或代码计算出的主目录子路径）。',
          file,
          line,
          code,
        })
      }
      if (/\bRemove-Item\b/iu.test(code) && /-Recurse\b/iu.test(code) && /(?:['"]\/['"]|['"][A-Za-z]:[\\/]['"])/u.test(code)) {
        add({
          id: 'ps-remove-root',
          severity: 'high',
          title: '递归删除根目录',
          message: 'Remove-Item -Recurse 的目标是磁盘根目录或 /，删除范围可能是整块磁盘。',
          file,
          line,
          code,
        })
      }
      if (/\b(?:Invoke-Expression|iex)\b/iu.test(code)) {
        add({
          id: 'ps-invoke-expression',
          severity: 'medium',
          title: '动态执行字符串代码',
          message: 'Invoke-Expression / iex 会执行运行时拼出的字符串，真正执行的命令无法仅从静态脚本确认。',
          file,
          line,
          code,
        })
      }
      if (/\b(?:Set-Acl|SetNamedSecurityInfoW|SetDacl|SetAccessRule|SetAccessControl|icacls)\b/iu.test(code)) {
        add({
          id: 'ps-permission-change',
          severity: 'medium',
          title: '修改文件/目录权限',
          message: '会修改目标文件或目录的 ACL/DACL；权限范围或回滚失败时可能影响访问。',
          file,
          line,
          code,
        })
      }
      if (/\b(?:Get-Content|Get-ChildItem|Get-Acl|Get-Item|Test-Path)\b/iu.test(code)) {
        record('read', file, line, `读取/枚举：${clip(code, 120)}`)
      }
      if (/\b(?:Set-Content|Add-Content|Out-File|New-Item|Copy-Item|Move-Item|Set-Acl|icacls|SetNamedSecurityInfoW|SetDacl)\b/iu.test(code)) {
        record('write', file, line, `写入/修改：${clip(code, 120)}`)
      }
      if (/\b(?:Set-Acl|SetNamedSecurityInfoW|SetDacl|icacls|SetAccessRule|SetAccessControl)\b/iu.test(code)) {
        record('permission', file, line, `修改权限：${clip(code, 120)}`)
      }
      if (/\b(?:Remove-Item|rmdir|del|rm)\b/iu.test(code)) {
        record('delete', file, line, `删除：${clip(code, 120)}`)
      }
      if (/\b(?:Invoke-WebRequest|Invoke-RestMethod|Start-BitsTransfer|curl|wget)\b/iu.test(code)) {
        for (const label of networkLabels(line, code, '')) record('network', file, line, label)
      }
    })
  }

  const checkShell = (file, lines, text, inline = false) => {
    eachLine(lines, (line, code) => {
      const trimmed = code.trim()
      if (trimmed === '' || trimmed.startsWith('#')) return
      if (/\brm\s+(?:-[^\s]*[rR][^\s]*[fF]?|-[^\s]*[fF][^\s]*[rR]?)\s+(?:--\s+)?(?:"\/"|'\/'|~\/?|\$HOME\/?)(?:\s|$|;)/u.test(code)) {
        add({
          id: 'sh-remove-root-or-home',
          severity: 'high',
          title: 'rm -rf 作用于根目录或主目录',
          message: 'rm -rf 的目标是 /、~ 或 $HOME，会递归删除整个根目录/用户主目录。',
          file,
          line,
          code,
        })
      }
      if (/\brm\s+(?:-[^\s]*[rR][^\s]*|-[^\s]*[fF][^\s]*)\s+\$\w+\b/u.test(code) && !/["']\$\w+["']/u.test(code)) {
        add({
          id: 'sh-remove-unquoted-variable',
          severity: 'high',
          title: '删除变量路径未加引号',
          message: 'rm 的目标变量没有加引号；变量为空时会退化成删除当前目录，含空格时可能删错路径。',
          file,
          line,
          code,
        })
      }
      if (/\bcurl\b[^|\n]*\|\s*(?:sudo\s+)?(?:ba)?sh\b/u.test(code)) {
        add({
          id: 'sh-curl-pipe-shell',
          severity: 'high',
          title: '下载内容直接交给 Shell 执行',
          message: 'curl ... | sh/bash 会把远程下载的内容直接执行，服务器返回内容变化即可改变实际执行代码。',
          file,
          line,
          code,
        })
      }
      if (/(?:^|[;&|]\s*)sudo\b/u.test(code)) {
        add({
          id: 'sh-sudo',
          severity: 'medium',
          title: '以 sudo 提权执行',
          message: '命令以 sudo 运行，拥有 root/管理员权限，出错时影响范围更大。',
          file,
          line,
          code,
        })
      }
      if (/\bchmod\s+(?:-R\s+)?777\b/u.test(code)) {
        add({
          id: 'sh-chmod-777',
          severity: 'medium',
          title: '权限被放宽为 777',
          message: 'chmod 777 让所有用户都可读写执行，可能扩大访问面。',
          file,
          line,
          code,
        })
      }
      if (/\brm\s+/u.test(code)) record('delete', file, line, `删除：${clip(code, 120)}`)
      if (/(?:^|\s)(?:cat|head|tail|less|grep|rg|ls|find|stat|wc)\b/u.test(code)) record('read', file, line, `读取：${clip(code, 120)}`)
      if (/(?:^|\s)(?:cp|mv|tee|touch|mkdir|chmod|chown|install)\b|>>?\s*\S/u.test(code)) record('write', file, line, `写入/修改：${clip(code, 120)}`)
      if (/\b(?:curl|wget)\b/u.test(code)) {
        for (const label of networkLabels(line, code, '')) record('network', file, line, label)
      }
      if (inline) return
    })
  }

  const checkPython = (file, lines, text) => {
    eachLine(lines, (line, code) => {
      const trimmed = code.trim()
      if (trimmed === '') return
      if (/\bshutil\.rmtree\s*\([^)]*(?:expanduser\s*\(|~|os\.environ\s*\[\s*['"]HOME|['"]\/['"]|os\.path\.home)/u.test(code)) {
        add({
          id: 'py-rmtree-home',
          severity: 'high',
          title: 'rmtree 指向主目录或根目录',
          message: 'shutil.rmtree 的目标是 ~、$HOME 或 /，会递归删除整个目录树。',
          file,
          line,
          code,
        })
      }
      if (/\bsubprocess\.(?:run|Popen|call|check_output|check_call)\s*\([^)]*shell\s*=\s*True/u.test(code)) {
        add({
          id: 'py-subprocess-shell',
          severity: 'medium',
          title: 'subprocess 使用 shell=True',
          message: 'shell=True 会把拼接后的字符串交给 shell 解释；输入含 shell 元字符时可能执行非预期命令。',
          file,
          line,
          code,
        })
      }
      if (/\b(?:eval|exec)\s*\(/u.test(code)) {
        add({
          id: 'py-dynamic-exec',
          severity: 'medium',
          title: '动态执行字符串代码',
          message: 'eval/exec 会执行运行时拼出的字符串，真正执行的代码无法仅从静态脚本确认。',
          file,
          line,
          code,
        })
      }
      if (/\b(?:open|Path)\s*\([^)]*['"][^'"]*(?:\.git-credentials|\.env|id_rsa|\.netrc)[^'"]*['"]/u.test(code)) {
        add({
          id: 'py-credential-file',
          severity: 'medium',
          title: '读取本机凭据/环境文件',
          message: '读取本机凭据或 .env 文件；内容可能包含明文密码或 token。',
          file,
          line,
          code,
        })
      }
      if (/\b(?:open|read_text|read_bytes)\s*\(/u.test(code)) record('read', file, line, `读取文件：${clip(code, 120)}`)
      if (/\b(?:write_text|write_bytes)\s*\(|open\s*\([^)]*['"][wa]/u.test(code)) record('write', file, line, `写入文件：${clip(code, 120)}`)
      if (/\b(?:os\.remove|os\.unlink|os\.rmdir|shutil\.rmtree)\s*\(/u.test(code)) record('delete', file, line, `删除：${clip(code, 120)}`)
      if (/\b(?:requests|httpx|aiohttp|urllib)\b/u.test(code)) {
        for (const label of networkLabels(line, code, '')) record('network', file, line, label)
      }
      if (/\bsubprocess\./u.test(code)) record('process', file, line, `执行子进程：${clip(code, 120)}`)
      if (/\b(?:os\.chmod|shutil\.chown|os\.chown)\s*\(/u.test(code)) record('permission', file, line, `修改权限：${clip(code, 120)}`)
    })
  }

  for (const script of checkedScripts) {
    const file = typeof script?.path === 'string' && script.path !== '' ? script.path : undefined
    if (file !== undefined) files.push(file)
    const lines = parseNumberedCode(script?.code)
    const text = lines.map(item => item.text).join('\n')
    if (lines.length === 0) continue
    if (script.language === 'javascript') checkJavaScript(file, lines, text)
    else if (script.language === 'powershell') checkPowerShell(file, lines, text)
    else if (script.language === 'shell') checkShell(file, lines, text)
    else if (script.language === 'python') checkPython(file, lines, text)
  }

  if (inlineCommand !== '') {
    const inlineLines = inlineCommand.split(/\r?\n/u).map((text, index) => ({ line: index + 1, text }))
    if (tool === 'pwsh') checkPowerShell(undefined, inlineLines, inlineCommand)
    else checkShell(undefined, inlineLines, inlineCommand, true)
  }

  // A read-only claim in the caller's description/justification does not prove that the
  // executable code is read-only. Point at the first real side effect if the claim is wrong.
  const claim = `${typeof options.description === 'string' ? options.description : ''} ${typeof options.justification === 'string' ? options.justification : ''}`
  const readOnlyClaim = /(?:只读|仅查看|只是查看|仅统计|只是统计|不会修改|不修改|不会删除|不删除|read[- ]?only|only (?:read|count|list|inspect)|without (?:changing|modifying|deleting))/iu.test(claim)
  const sideEffects = effects.filter(item => item.kind !== 'read')
  if (readOnlyClaim && sideEffects.length > 0) {
    const first = sideEffects[0]
    const kinds = []
    if (ops.delete.size > 0) kinds.push(`删除（${ops.delete.size} 处）`)
    if (ops.write.size > 0) kinds.push(`写入/修改（${ops.write.size} 处）`)
    if (ops.permission.size > 0) kinds.push(`权限修改（${ops.permission.size} 处）`)
    if (ops.network.size > 0) kinds.push(`网络请求（${ops.network.size} 处）`)
    add({
      id: 'claim-mismatch',
      severity: ops.delete.size > 0 || ops.permission.size > 0 ? 'high' : 'medium',
      title: '理由称只读，但代码有副作用',
      message: `工具理由/说明声称只读或不修改，但脚本实际包含：${kinds.join('、')}。`,
      ...(first.file === undefined ? {} : { file: first.file }),
      ...(first.line === undefined ? {} : { line: first.line }),
    })
  }

  findings.sort((left, right) => (SEVERITY_ORDER[right.severity] ?? 0) - (SEVERITY_ORDER[left.severity] ?? 0)
    || (left.file ?? '').localeCompare(right.file ?? '')
    || (left.line ?? 0) - (right.line ?? 0))

  let severity
  for (const finding of findings) severity = severityMax(severity, finding.severity)
  const counts = { high: 0, medium: 0, low: 0 }
  for (const finding of findings) counts[finding.severity] += 1
  const labels = kind => [...new Set(ops[kind].values())].slice(0, 8)
  const reads = labels('read')
  const changes = [...labels('write'), ...labels('delete'), ...labels('permission'), ...labels('network')].slice(0, 8)
  const steps = []
  for (const item of effects) {
    if (!steps.includes(item.label)) steps.push(item.label)
    if (steps.length >= 6) break
  }
  const fileNames = [...new Set(files.map(basename).filter(Boolean))]
  const scope = fileNames.length === 0 ? '命令' : fileNames.join('、')
  const effectCount = [...ops.write, ...ops.delete, ...ops.permission, ...ops.network].length
  let summary
  if (findings.length > 0) {
    const countsText = [counts.high > 0 ? `高 ${counts.high}` : '', counts.medium > 0 ? `中 ${counts.medium}` : '', counts.low > 0 ? `低 ${counts.low}` : ''].filter(Boolean).join('，')
    const top = findings.slice(0, 2).map(item => item.title).join('；')
    summary = `本地机械检查：${scope} 发现 ${findings.length} 个问题（${countsText}）；主要是：${top}。`
  } else if (effectCount > 0) {
    summary = `本地机械检查：${scope} 包含 ${effectCount} 项写入/删除/权限/网络操作，未命中内置问题规则。`
  } else {
    summary = `本地机械检查：${scope} 未命中内置问题规则，也没有识别到明显的写入/删除/网络副作用。`
  }
  return {
    summary,
    steps,
    reads,
    changes,
    findings,
    counts,
    severity,
    attention: findings.length > 0 ? `${findings[0].title}：${findings[0].message}` : '',
    confidence: 'high',
    checkedFiles: files,
  }
}
