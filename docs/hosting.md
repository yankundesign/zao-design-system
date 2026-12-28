# Hosting the docs on Cloudflare Pages

Run `pnpm docs:build` from the repository root. It enables Next.js static export
and generates `apps/docs/out`, including the current Quiet instrument stylesheet.
The exported `_headers` file gives that stylesheet route its CSS content type.
Local development and component tests keep the Node.js server and read live study files.

Use these Pages build settings:

| Setting                | Value                                                              |
| ---------------------- | ------------------------------------------------------------------ |
| Root directory         | Repository root (leave blank)                                      |
| Build command          | `pnpm docs:build`                                                  |
| Build output directory | `apps/docs/out`                                                    |
| Framework preset       | Next.js (Static HTML Export), with the command and directory above |
| Node version           | 24, matching `.nvmrc`                                              |

Choose a production branch that contains the current docs and static-export setup.
After the first successful deployment, add `zaoui.dev` under the Pages project's
custom domains.
