# BriefReady research kit (26-hour version)

Report every number as collected, even if small: "12 responses", not "users say".

## 1. Survey (Google Forms, about 3 minutes)

Title: **How do you handle vague client requests?**
Intro: `We're students building a free tool for freelancers. Anonymous, 3 minutes. No names or client details needed.`

1. What best describes you? *(one)* Freelancer / Work at an agency (2-15 people) / Student or junior builder / Other
2. Where do client requests usually reach you? *(several)* WhatsApp / Email / LinkedIn / Upwork or Fiverr / In person or calls / Other
3. In the last 3 months, roughly how many requests were missing key details? *(one)* None / Less than a quarter / About half / Most / Almost all
4. Which details are most often missing? *(several)* Pages / Features / Who provides text and images / Design style / Deadline / Budget / Hosting or domain / What "done" means / Number of revisions
5. In the last 3 months, how many projects needed redoing because you and the client pictured different things? *(number)*
6. On your last unclear project, about how many unpaid hours did you spend because of it? *(number)*
7. What do you do today when a request is vague? *(short text)*
8. How useful would a tool be that shows what's missing and drafts the questions to send? *(1-5)*
9. Would anything stop you pasting a client's message into such a tool? *(several)* Privacy / Client might object / Don't trust AI / Takes too long / Nothing / Other
10. Can we contact you for a 10-minute call? *(optional contact field)*

Share in: college groups, LinkedIn, Discord and Reddit freelance communities. Ask the team to share too.

## 2. Interview script (10 minutes, by phone)

Opening: `Thanks for your time. Nothing you say will be shared with your name. OK if I take notes?`

1. Tell me about the last client request that was vague. What did you have to guess, and what happened?
2. How did you ask for the missing details? How long did it take to get answers?
3. *(Read out: "Build a modern website quickly.")* What would you ask this client first?
4. Which words in client messages worry you most?
5. What would make you trust a tool that reviews a request? What would make you distrust it?

Write down: role, the answer to 3 in their exact words, and every vague word they mention (add new ones to `data/lexicon.json`).

## 3. Usability test (10 minutes each, 5 people)

Setup: the live app, a stopwatch, and the request below on paper. Don't help unless they're stuck for 60 seconds.

> "hi, need a website for my yoga studio, nice and calm look, need it soon, will share photos. budget is flexible"

**Task A (manual):** `Write the questions you'd send this client before quoting.` Start the stopwatch; stop when they say they're done.
**Task B (BriefReady):** `Now use BriefReady to get questions you'd be happy to send.` Time it the same way.

Then ask:
1. How useful was this, from 1 to 5?
2. Would you send these questions as they are? What would you change?
3. Was any label wrong or confusing?

| Tester | Role | Task A time | Task B time | Rating 1-5 | Would send as-is? | Notes |
|---|---|---|---|---|---|---|
| T1 | | | | | | |
| T2 | | | | | | |
| T3 | | | | | | |
| T4 | | | | | | |
| T5 | | | | | | |

## 4. Test set check (before handing to Megharaj)

`eval/corpus/synthetic.json` holds 12 requests drafted by Claude and marked `"labellers": ["claude-draft"], "agreed": false`.

1. Read each request and its labels. Change any label you disagree with.
2. Then set `"labellers": ["claude-draft", "jeevan"]` and `"agreed": true`.
3. Add real requests (with permission, names and numbers removed) as `"source": "interview"` or `"jobpost"`.

When reporting accuracy, say how many requests were synthetic.
