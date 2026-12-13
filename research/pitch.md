# BriefReady pitch: 3 minutes

Every number below is real: the desk research is in `research/findings.md`, the test result comes from `npm run eval`. We ran no survey or interviews, so the script doesn't claim any. Rehearse twice with a timer.

## 0:00-0:25 The problem
"A client sends you one line: *'Build a modern website quickly.'*
That message tells you one thing: they want a website. Not how many pages, not what 'modern' means, not whether 'quickly' is two days or two months.
So you guess, or you spend days going back and forth. And guesses turn into disputes."

## 0:25-0:50 Why it matters
"This isn't rare. PMI found 52% of projects had scope creep, and 47% of failed projects missed their goals because of poor requirements. NASA research shows a fix that costs 1 unit at the requirements stage costs 21 to 78 units later.
We read 17 real website job posts on Freelancer. 16 of them never said who supplies the content or gave a single design reference, none said how many revisions were included, and the median post scored 36 out of 100."

## 0:50-2:10 Live demo
1. Paste "Build a modern website quickly." Click **Review request**.
2. Point at the score: "Clarity [the number on screen] out of 100: not ready to quote." *(Gemini also marks "build a website" Unclear, so it scores lower than the rules' 21. Say the number on screen.)*
3. Hover **"modern"**: "It's Unclear, and here's the client's exact word, highlighted."
4. Point at the Missing items: "Pages, budget, deadline: never mentioned, so the brief says *To be confirmed*. We never fill a gap on the client's behalf."
5. Open **Questions**: "Five to eight questions, most important first, ready to send."
6. Click **Copy questions**, paste into WhatsApp or email.

If the AI is down, the app switches to its built-in rules on its own and shows a note. Say: "Even with no AI, it still works."

## 2:10-2:40 Why trust it
"Most AI writers fill gaps with plausible guesses. BriefReady can't: code checks that every Confirmed item is an exact quote from the client. If the AI invents something, it gets flagged, never confirmed. Client text isn't stored on any server."
Results: "On 12 test requests we wrote ourselves, Rules mode matched our labels on 117 of 120 fields. That's a self-check, not a benchmark; measuring it on real requests is our next step."

## 2:40-3:00 Close
"BriefReady moves clarification to the cheapest moment in a project: before any work begins. And it never puts words in the client's mouth. Thank you."

## Demo-day checklist
- [ ] Live URL open in one tab, backup video in another
- [ ] Sample request pasted in a note, ready to copy
- [ ] One full review and Answer Merge tested on the presenting laptop
- [ ] Phone silent, screen zoom at 125% so judges can read it
- [ ] Local backup started and checked (below)

## Backups, in order
1. **Bad deploy on the live site:** in the Vercel dashboard, open the project, go to **Deployments**, find the last good production deploy, and choose **Instant Rollback**. That takes seconds and needs no code. On the free plan this may only go back to the deploy just before the current one, so avoid merging anything on demo morning.
2. **Live site down or no internet:** run the app on the presenting laptop. Do this the night before, with the repository cloned and `npm ci` done:
   ```
   npm run demo
   ```
   Then open `http://localhost:3000`. Without a `GEMINI_API_KEY` in `.env.local`, it uses the built-in rules and needs no internet; the Very vague sample then scores **10**, not 0. With the key and internet, it uses Gemini like the live site.
3. **Laptop fails:** play the backup video.

The Vercel deploy URLs (`hack-vortex-breif-ready-….vercel.app`) are behind Vercel login, so they only open for a team member signed in to Vercel. Use the main live URL for judges.
