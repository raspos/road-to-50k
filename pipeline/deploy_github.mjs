// pipeline/deploy_github.mjs
import { execSync } from "node:child_process";

const input = "protocol=https\nhost=github.com\n\n";
const output = execSync("git credential fill", { input, encoding: "utf8" });
let username = "";
let token = "";

for (const line of output.split("\n")) {
  if (line.startsWith("username=")) username = line.slice(9).trim();
  if (line.startsWith("password=")) token = line.slice(9).trim();
}

if (!token) {
  console.error("No GitHub token found in git credential helper.");
  process.exit(1);
}

const headers = {
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "User-Agent": "DataBrew-RoadTo50K-Deployer",
};

const userRes = await fetch("https://api.github.com/user", { headers });
if (!userRes.ok) {
  console.error(`GitHub API auth failed: ${userRes.status}`);
  process.exit(1);
}
const userData = await userRes.json();
console.log(`✓ Authenticated as: ${userData.login}`);

const repoName = "road-to-50k";
const repoRes = await fetch(`https://api.github.com/repos/${username}/${repoName}`, { headers });

if (repoRes.status === 404) {
  console.log(`Creating public repository ${username}/${repoName}...`);
  const createRes = await fetch("https://api.github.com/user/repos", {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      name: repoName,
      description: "ROAD TO $50K | 대한민국 5만 달러의 조건 — 한국은 어떻게 5만 달러 국가가 될 수 있을까. (DataBrew)",
      homepage: `https://${username}.github.io/${repoName}/`,
      private: false,
      has_issues: true,
    }),
  });
  if (!createRes.ok) {
    console.error(`Failed to create repo: ${createRes.status}`, await createRes.text());
    process.exit(1);
  }
  const repoData = await createRes.json();
  console.log(`✓ Repository created: ${repoData.html_url}`);
} else if (repoRes.ok) {
  console.log(`✓ Repository https://github.com/${username}/${repoName} already exists.`);
} else {
  console.error(`Unexpected repo status: ${repoRes.status}`);
  process.exit(1);
}

// Configure GitHub Pages with build_type: "workflow" (GitHub Actions)
const pagesRes = await fetch(`https://api.github.com/repos/${username}/${repoName}/pages`, { headers });
if (pagesRes.status === 404) {
  console.log("Enabling GitHub Pages (GitHub Actions workflow build_type)...");
  const enableRes = await fetch(`https://api.github.com/repos/${username}/${repoName}/pages`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ build_type: "workflow" }),
  });
  if (enableRes.ok) {
    const pData = await enableRes.json();
    console.log(`✓ GitHub Pages enabled: ${pData.html_url || `https://${username}.github.io/${repoName}/`}`);
  } else {
    console.log(`Note on Pages setup (${enableRes.status}):`, await enableRes.text());
  }
} else if (pagesRes.ok) {
  // Ensure build_type is workflow
  await fetch(`https://api.github.com/repos/${username}/${repoName}/pages`, {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ build_type: "workflow" }),
  });
  const pData = await pagesRes.json();
  console.log(`✓ GitHub Pages already enabled: ${pData.html_url}`);
}
