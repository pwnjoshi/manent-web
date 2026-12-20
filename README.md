# Manent Winter Relay

[Open the live board](https://main.d3ngo3rcq1l3u5.amplifyapp.com/) · [Watch the 1 min 47 sec demo](https://main.d3ngo3rcq1l3u5.amplifyapp.com/Demo.mp4)

## Winter Hacks project write-up

It is the end of a cold evening on campus. The volunteer taking over a winter clothing drive sees 42 blankets in a storeroom. Can she promise 42 complete kits to local shelters? With only 18 pairs of socks, she can promise just 18.

Winter Relay gives that volunteer one place to check what is ready, what to request from donors and where to deliver next. Each kit contains one blanket, one pair of socks and one warm cap. The board recommends urgent locations first, then follows request order. Volunteers confirm actual deliveries. Each confirmation deducts all three items, updates the location and records the handover history.

## Try the complete shift in a minute

1. Open the live board without signing in. The sample uses fictional locations. Choose **Restore sample** at the bottom if needed.
2. Select **Update supplies**. Change pairs of socks from 18 to 30 and save. Ready kits rise from 18 to 30.
3. Choose **Deliver 22 kits** and confirm the simulated delivery. North Gate now has all 30 kits. River Road is next and 8 complete kits remain available.
4. Select **Share handover**, copy the snapshot link and open it in a private window. You should see 36 delivered and 34 outstanding. The donor request is 14 blankets, 26 pairs of socks and 21 caps.
5. Try **Start empty** to plan a different drive. Add requests, edit priorities, record partial deliveries or print the board.

## How AWS fits

AWS Amplify Hosting serves the HTML, CSS, original SVG artwork and JavaScript over HTTPS. A volunteer can open a link on a phone without installing anything or creating an account. Inventory calculations run in the browser. Ready kits equal the smallest of the three stock counts and outstanding demand. Each donation gap is outstanding demand minus that item's stock, floored at zero.

## Handover and privacy

The original board uses local browser storage. The snapshot link encodes a separate editable copy in the URL fragment, including up to ten recent updates. Anyone with the link can read and change their copy. Use public location labels only. Keep one active coordinator and pass on the newest link at each shift change. There is no concurrent sync or authentication. Long links may be truncated by messaging apps. Copy the summary or print the board as a backup.

## Run locally

From this directory run `python -m http.server 8000` and visit http://localhost:8000/. No dependencies, cloud keys or login required.

## Scope

Winter Relay is a standalone Winter Hacks project under the existing Manent name. The winter inventory, delivery planner, artwork and handover experience were built for this event with AI coding assistance. The older Manent meeting product is outside this submission. The walkthrough uses browser captures of the deployed app and synthesized narration.
