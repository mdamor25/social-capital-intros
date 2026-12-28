# The Social Capital

I research guests, reach out and co-host interviews for [The Social Capital](https://www.thesocialcapital.co/). We also work with student clubs to host [fireside chats at Villanova](https://maxwelldamore.online/#entrepreneurship).

[Open the guest tracker with fictional guests](https://mdamor25.github.io/social-capital-intros/)

If two guests recommend the same person, I want to remember both offers without sending that person two emails. In the sample, Rowan and Drew both mentioned Noor. Once you mark Drew as connected, you’ll see two ways to get introduced to Noor. She still shows up once on the list.

Once a guest says yes, we can record the interview or event date and give ourselves an earlier deadline to prep.

### Where the notes go

The public demo resets on refresh. **Save file** downloads a plain-text copy of the contact details and notes. Keep that file private.

Our private version saves online. If we edit the same person at the same time, it shows the latest entry and keeps the second draft open so we can sort it out.

[Introduction logic](./intros.mjs) · [How edits are checked](./changes.mjs)

To run the demo locally, start `python -m http.server 8000 --bind 127.0.0.1` and open [localhost:8000](http://localhost:8000). Run the tests with `node --test` on Node 20+.

Built with Codex assistance.
