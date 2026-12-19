import fs from 'node:fs'
import zlib from 'node:zlib'

const file = process.env.QF_SESSION_FILE
const out = zlib.zstdDecompressSync(fs.readFileSync(file)).toString('utf8')
const rows = out.split('\n').filter(Boolean).map(line => JSON.parse(line))
const tail = Number(process.env.QF_TAIL ?? 40)
for (const row of rows.slice(-tail)) {
  const type = row.type ?? row.event?.type
  const data = row.data ?? row.event?.data
  if (type === 'agent/inbox/spliced') {
    console.log(`${row.seq ?? row.event?.seq} ${new Date(row.time ?? row.event?.time).toISOString()} ${type} target=${data.target} start=${data.start} removed=${data.removedCount ?? 0} inserted=${data.inserted?.map(m => m.id + ':' + (m.content?.filter(b => b.type === 'text').map(b => b.text).join('') ?? '').slice(0, 30))} outcome=${data.outcome}`)
  } else if (type === 'turn/end' || type === 'turn/start' || type === 'step/start' || type === 'step/end' || type === 'user/message') {
    console.log(`${row.seq ?? row.event?.seq} ${new Date(row.time ?? row.event?.time).toISOString()} ${type} ${type === 'turn/end' ? JSON.stringify(data.reason) : type === 'user/message' ? data.id + ':' + (data.content?.filter(b => b.type === 'text').map(b => b.text).join('') ?? '').slice(0, 30) : ''}`)
  }
}
