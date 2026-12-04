# Security

Dissent is a hackathon project on Hedera testnet and Ethereum Sepolia. Nothing in it holds real value.

- **Reporting:** open a private security advisory on this repository, or email the maintainer.
- **Secrets:** keys live only in environment settings (Vercel project settings, a local `.env.local`). They are never committed; CI scans for them.
- **Deployments:** each juror is its own project holding only its own key. The web app holds no juror key. The demo owner override is off on every deployment.
- **Public demo limits:** every public route has a per-client rate limit and a global hourly budget, so the demo cannot be made to spend more than a few cents of model credit an hour.
