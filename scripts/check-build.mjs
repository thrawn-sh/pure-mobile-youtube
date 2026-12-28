// Lets a release through only when the CI build of the same commit
// succeeded: asks the Gitea API for the jobs of the repository and checks the
// latest run of .gitea/workflows/build.yml for the commit. Needs
// GITHUB_SERVER_URL, GITHUB_REPOSITORY and GITHUB_SHA, as in Gitea Actions,
// and GITEA_TOKEN where the repository is not public.
import { pathToFileURL } from "node:url";

export const buildWorkflow = "build.yml";
const pageSize = 50;
const pages = 4;

// tasks: the jobs from /actions/tasks; the verdict on the latest run of
// the build workflow for the commit, all of whose jobs must have succeeded
export function buildVerdict(tasks, sha) {
  const builds = tasks.filter((task) => task.workflow_id === buildWorkflow && task.head_sha === sha);
  if (builds.length === 0) {
    return { ok: false, reason: `no build of ${sha.slice(0, 7)} found: push it and wait for the build` };
  }
  const latest = Math.max(...builds.map((task) => task.run_number));
  const jobs = builds.filter((task) => task.run_number === latest);
  const unfinished = jobs.find((task) => task.status !== "success");
  if (unfinished) {
    return { ok: false, reason: `the build of ${sha.slice(0, 7)} is ${unfinished.status}: ${unfinished.url}` };
  }
  return { ok: true, reason: `the build of ${sha.slice(0, 7)} succeeded: ${jobs[0].url}` };
}

async function tasksOf(server, repository, token) {
  const tasks = [];
  for (let page = 1; page <= pages; page += 1) {
    const response = await fetch(`${server}/api/v1/repos/${repository}/actions/tasks?limit=${pageSize}&page=${page}`, {
      headers: token ? { Authorization: `token ${token}` } : {},
    });
    if (!response.ok) {
      throw new Error(`the Gitea API answered ${response.status} for the jobs of ${repository}`);
    }
    const { workflow_runs: found } = await response.json();
    tasks.push(...found);
    if (found.length < pageSize) {
      break;
    }
  }
  return tasks;
}

async function main() {
  const { GITHUB_SERVER_URL: server, GITHUB_REPOSITORY: repository, GITHUB_SHA: sha, GITEA_TOKEN: token } = process.env;
  if (!server || !repository || !sha) {
    throw new Error("GITHUB_SERVER_URL, GITHUB_REPOSITORY and GITHUB_SHA are not set: run it in Gitea Actions");
  }
  const verdict = buildVerdict(await tasksOf(server, repository, token), sha);
  if (!verdict.ok) {
    throw new Error(`no release: ${verdict.reason}`);
  }
  console.log(verdict.reason);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
