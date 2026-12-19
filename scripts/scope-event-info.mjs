import { readSessionFrames } from './scope-test-scan.mjs'

const [file, fromArgument, toArgument] = process.argv.slice(2)
const from = Number(fromArgument)
const to = Number(toArgument)
const entries = readSessionFrames(file)
for (const entry of entries) {
  const event = entry.event ?? entry
  if (event.seq === undefined || event.seq < from || event.seq > to) continue
  console.log(`${event.seq}\t${event.type}\t${JSON.stringify(event.data ?? {}).slice(0, 220)}`)
}
