// 진행 중인 작업 한눈에 보기: main의 TASKS.md(완료 제외) + 워크트리별 앞선 커밋·미커밋 변경. Usage: npm run status
import { execFileSync } from 'node:child_process';

const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const indent = (s: string) => s.split('\n').map(l => '  ' + l).join('\n');

// 워크트리마다 TASKS.md 사본이 따로 있으므로 기준은 main 브랜치의 것
console.log('# 작업 목록 (main:docs/TASKS.md, 완료 제외)');
for (const line of git('show', 'main:docs/TASKS.md').split('\n'))
  if (line.startsWith('|') && !line.includes('| 완료 |')) console.log(line);

for (const block of git('worktree', 'list', '--porcelain').split(/\n\n/)) {
  const path = block.match(/^worktree (.+)$/m)![1];
  const branch = block.match(/^branch refs\/heads\/(.+)$/m)?.[1] ?? '(detached)';
  const base = branch === 'main' ? 'origin/main' : 'main'; // main은 push 안 한 커밋을 본다
  const ahead = git('-C', path, 'log', '--oneline', `${base}..HEAD`);
  const dirty = git('-C', path, 'status', '--short');
  console.log(`\n## ${branch}  (${path})`);
  console.log(ahead ? `${base}보다 앞선 커밋:\n${indent(ahead)}` : `${base}보다 앞선 커밋 없음`);
  console.log(dirty ? `커밋 안 된 변경:\n${indent(dirty)}` : '커밋 안 된 변경 없음');
}
