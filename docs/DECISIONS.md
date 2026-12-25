# Decisions

Choices made while building without the owner present. Newest last.

| # | Decision | Why |
|---|---|---|
| D1 | Built on the starter kit instead of starting again | It already matches the required stack and the SRS, and has real tests. The remote repository was empty, so there was no history to preserve. |
| D2 | Business, investor, financial, legal and marketing files are not in the repository | The repository is public. Those files stay in the owner's folder. |
| D3 | One `main` branch and one live environment | The handbook describes staging and production branches. The build brief says `main` is always deployable and asks for one free deployment. A production branch can be added later without code changes. |
| D4 | The live site runs as `APP_ENV=staging` | NF-07 says production must refuse test payment and test SMS settings, while the brief says payments stay in sandbox and no SMS account exists. So `APP_ENV=production` still refuses them, and `APP_ENV=staging` allows only clearly labelled sandbox adapters. |
| D5 | On staging, only listed test numbers can sign in, with a code kept in the host settings | There is no SMS provider yet. The server never prints or returns a code. Any other number gets a clear refusal. |
| D6 | Photos are stored in PostgreSQL until R2 keys exist | The SRS names Cloudflare R2, which needs an account and card. The storage adapter is chosen by settings, so R2 takes over when its keys are set. |
| D7 | The Android APK is built on GitHub Actions | EAS needs an Expo login that is not on this machine. The same project still builds on EAS once `EXPO_TOKEN` is set. |
