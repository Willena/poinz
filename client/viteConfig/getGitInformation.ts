import {execSync} from 'child_process';

export interface GitInformation {
  branch: string;
  hash: string;
}

export function getGitInformation(): GitInformation {
  const gitExecOptions = {cwd: __dirname, timeout: 1000, encoding: 'utf-8'} as const;
  const abbrev = execSync('git rev-parse --abbrev-ref HEAD', gitExecOptions);
  const short = execSync('git rev-parse --short HEAD', gitExecOptions);

  return {
    branch: abbrev.split('\n').join(''),
    hash: short.split('\n').join('')
  };
}
