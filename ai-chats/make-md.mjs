// Turns every Claude Code session file (.jsonl) in this folder into a .md file.
// Every message is copied word for word, in the order it is saved in the file.
// Then it reads the .md files back and checks that no message is missing.
//
// It needs the original .jsonl files in this folder. They are not public.
// Run it with:  node ai-chats/make-md.mjs

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const folder = fileURLToPath(new URL('.', import.meta.url));

const time = (stamp) => new Date(stamp).toLocaleString('en-IN', {
  timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});

function readRecords(file) {
  return readFileSync(folder + file, 'utf8').split('\n').filter((line) => line.trim()).map((line) => JSON.parse(line));
}

// The app saves some of its own notes in the same place as my messages.
// They stay in the .md file, but they are not marked "Me", because I did not type them.
function isAppNote(record, text) {
  return Boolean(record.isMeta || record.isCompactSummary)
    || text.startsWith('<local-command-stdout>')
    || text.startsWith('[Request interrupted by user');
}

function readMessages(records) {
  const messages = [];
  for (const record of records) {
    if (record.type !== 'user' && record.type !== 'assistant') continue;
    const content = record.message.content;
    const texts = typeof content === 'string'
      ? [content]
      : content.filter((part) => part.type === 'text').map((part) => part.text);
    for (const text of texts) {
      let who = 'Claude Code';
      if (record.type === 'user') who = isAppNote(record, text) ? 'Claude Code (automatic note)' : 'Me';
      messages.push({ who, text, time: time(record.timestamp) });
    }
  }
  return messages;
}

// Claude's replies are already Markdown. Everything else goes in a code block,
// so that GitHub shows each character and line break exactly as it was typed.
function block({ who, text }) {
  if (who === 'Claude Code') return text;
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((ticks) => ticks.length));
  const fence = '`'.repeat(Math.max(3, longest + 1));
  return `${fence}text\n${text}\n${fence}`;
}

const heading = (message, i) => `## ${i + 1}. ${message.who}\n\n*${message.time}, India time*\n\n`;

function toMarkdown(file, messages) {
  const top = `# AI chat: ${file}\n\n`
    + `Made by \`make-md.mjs\` from \`${file}\`. Every message is copied word for word, in order. `
    + 'The commands Claude Code ran, and their results, are only in the original .jsonl file, which is not public.\n\n';
  return top + messages.map((message, i) => `${heading(message, i)}${block(message)}\n\n`).join('');
}

function check(records, messages, markdown) {
  const problems = [];

  // 1. Every message is in the .md file, whole and in order.
  let from = 0;
  messages.forEach((message, i) => {
    const wanted = heading(message, i) + block(message);
    const at = markdown.indexOf(wanted, from);
    if (at === -1) problems.push(`Message ${i + 1} (${message.who}) is missing or changed`);
    else from = at + wanted.length;
  });

  // 2. The app also keeps a separate list of what I sent. Each entry must be there under "Me".
  const mine = messages.filter((message) => message.who === 'Me').map((message) => message.text);
  const sent = records.filter((r) => r.type === 'queue-operation' && r.operation === 'enqueue').map((r) => r.content);
  const left = [...mine];
  for (const text of sent) {
    const at = left.findIndex((m) => m === text || (text.startsWith('/') && m.includes(`<command-name>${text.split(' ')[0]}</command-name>`)));
    if (at === -1) problems.push(`Sent by me but not found: ${JSON.stringify(text.slice(0, 80))}`);
    else left.splice(at, 1);
  }

  return { problems, mine: mine.length, sent: sent.length };
}

let failed = false;
for (const file of readdirSync(folder).filter((name) => name.endsWith('.jsonl')).sort()) {
  const records = readRecords(file);
  const messages = readMessages(records);
  const target = folder + file.replace(/\.jsonl$/, '.md');
  writeFileSync(target, toMarkdown(file, messages));

  const { problems, mine, sent } = check(records, messages, readFileSync(target, 'utf8'));
  const claude = messages.filter((message) => message.who === 'Claude Code').length;
  console.log(`${file}: ${messages.length} messages (${mine} from me, ${claude} from Claude Code, ${messages.length - mine - claude} automatic notes)`);
  console.log(`  the app's own list has ${sent} messages sent by me`);
  console.log(problems.length ? `  PROBLEMS:\n  ${problems.join('\n  ')}` : '  nothing missing');
  failed ||= problems.length > 0;
}
process.exitCode = failed ? 1 : 0;
