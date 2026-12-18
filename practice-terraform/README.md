# Terraform Practice

Open https://terraform.yashbhangale.com with the password in
`~/.config/practice-terraform/password` on boii. This is one private, shared
profile. Use one tab at a time. Each retake shuffles questions and answers.
The 60-minute clock runs on the server even with the browser closed. Selections
and flags persist on the exam PVC. Check the Saved indicator before leaving.
The latest 40 submissions can be reviewed with explanations and topic scores.

The [Terraform Associate 004 objectives](https://developer.hashicorp.com/certifications/terraform-associate)
guide the original material. The number of questions, topic mix and 80% study
target are practice choices. No certification questions were sourced from dumps.
There are 150 conceptual items, 70 CLI-checked expressions and 55 parameterized
drills across five exams. No cloud credentials or Terraform apply access are needed.

Run `node test.js` from this directory to verify the five forms and shuffled keys.
Question files use pipe separators. The first option is correct, or the first
two for stems beginning with Which two or What two. The final field explains
the answer. Never serve these files directly.

The practice-terraform namespace contains a non-root Node service, a PVC and a
dedicated Cloudflare connector. The app has no service account token and its
network policy denies egress. Secrets lab and tf-tunnel-credentials are managed
outside Git. Deployment is direct on boii using a local containerd image.
Use `bash build.sh VERSION` with a fresh integer tag for updates when idle.
A rollout resets login sessions. To roll back, restore the prior image tag
in deploy.yaml and apply that file while the prior image remains available.
Removing the dedicated DNS record ends public routing without removing history.
