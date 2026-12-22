# Traceline design rules

Read this before changing or adding a screen.

## The idea

Traceline is a **quiet** app: a neutral page, one accent, type doing the work.
Its one loud moment is the line that joins a claim to whoever made it. Everything
else stays calm so that the line stands out.

Most people-search sites use urgency, progress bars and paywalls. Traceline does
the opposite. It answers at once, hides nothing, and says how thin the evidence is.

## Rules

**Red means traced.** The accent (`--line`) is for the line, what it touches, and
the search result count. Never use it for decoration, buttons or errors.

**Strength is a line style, not a color.** Strong is solid, fair is dashed, weak
is dotted. Do not add green and red badges.

**One job per screen.** Search finds a person. A report shows who said what.
No tabs, cards, shadows, pills or gradients.

**One typeface.** Hanken Grotesk, self-hosted, because the app makes no outside
requests. Sizes in use: 14 and 15 for labels, 16 and 17 for reading, 21 to 24 for
sentences that matter, 72 for headlines, up to 108 for the search box.

**Say it is fake in the design, not in a box.** The notice sits in the sticky top
bar so it is in every screenshot. Every report headline ends "who does not
exist". Keep both.

**Motion only explains.** The line draws from claim to source in 420 ms and
settles. Nothing else moves, and with reduced motion it does not either.

**One phrase per fact.** A person's evidence is always "5 of 21 claims are
solid", from `tallyText()`. Do not reword it per screen.

**Never fake work.** Search takes milliseconds, so there is no progress screen.
Do not add one.

## Every state is a real screen

People should always know what just happened, how to take it back, and what to do
next. Before adding a feature, write down what happens when it is empty, wrong,
interrupted or undone.

| State | What we do |
|---|---|
| Nothing typed | Say what the site is, offer three ways in |
| No match | Offer the closest searches that do find someone, with counts |
| Search cleared | Offer to bring it back |
| Claim or source picked | Name it in the bar, draw the line, put it in the URL |
| Picked again, or Escape | Take it back |
| Back from a report | Same search, same rows, same scroll position |
| Report number does not exist | Say what valid numbers look like, offer search |
| A page fails to draw | Own it, say nothing is lost, offer reload |
| The app cannot start | Plain HTML in `index.html`, with the fix for `file://` |
| JavaScript is off | Say why it is needed |

## Voice

Short, plain and a little dry. Talk about claims and sources, not feeds, fields
or provenance. When something fails, never blame the reader.

## Phones

There is no room for lines between columns at 820px and below. Each claim carries its
own piece of line on the left edge, and its answer opens in place.
