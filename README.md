# The Social Capital · Introductions

Esteban and I run The Social Capital. When we wrap up a call, sometimes the person we just talked to would be a great guest. Sometimes they know three other people we should talk to. I wanted a way to keep track of both without us reaching out to the same person twice.

[Open the guest list](https://mdamor25.github.io/social-capital-intros/)

The sample starts with Noor. Two people mentioned her, but only one of them has spoken with us. Mark Drew as connected and go back to Noor. There's another way to reach her now, and she still only shows up once on the follow-up list.

### How the handoff works

One of us owns each follow-up. The list can be filtered by owner, by what's due, or just by people who can make introductions. The text download gives that owner all their open follow-ups, including the next date and the shortest known route.

The full list travels as a JSON file. Start blank for a new list, save it privately and open it again next time. There's no shared server yet. If two people work from separate copies, nothing merges their edits. The export contains the notes in plain text, so keep real lists out of GitHub.

### Still working on

I'd like to handle two edits to the same introduction without making somebody sort through two copies of the file. For now, pass one current copy back and forth.

[How introductions are traced](./intros.mjs) · [Tests](./intros.test.mjs)

Run `node --test` with Node 20 or later. For local use, run `python -m http.server 8000 --bind 127.0.0.1` and open [localhost:8000](http://localhost:8000). All sample contacts are fictional. Built with Codex assistance.
