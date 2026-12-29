# Branch Wars Core IIII 4.5 multiplayer

Use the 4.5 build on every device and the host server. The room still identifies the 4.3 or 4.4 simulation rules separately. The host chooses whether to enable Main Street and financial groups. Room confirmations distinguish Main Street from earlier 4.4 campaigns. Restoring a 4.3 backup keeps the original rules. Rematches retain the room settings.

Open **Settings** in a confirmation lobby to check all rules. **Private codes** holds your resume code and any invitations you control. After closing, **Results → Forecast history** shows the estimates for your submissions in this bank and tenure. A private estimate does not appear in other players’ comparisons.

Only submitted plans are saved in a room. Review your plan before closing a browser. Unsubmitted drafts can be lost. A locked order stays committed through disconnects unless its owner successfully recalls it under the optional room rule. The next month starts when all active executives submit or the agreed deadline and grace period expire.

| Mode | Who settles the month | When a player closes the game |
| --- | --- | --- |
| Pass & Play | The local browser | Use the local game save. |
| Hosted room or LAN | The Node room process | The server keeps the seat and previously submitted orders. Timed turns can progress with every browser closed. |
| GitHub Repository Link | The host browser | Accepted orders and the last completed game stay in a private repository. The host must reopen to advance. |
| Direct peer | The inviting browser | The host can send a new invite or resume a named checkpoint. A shared folder can reconnect open games automatically. |

## Recover a draft after refreshing the tab

Online, GitHub and Direct games can keep a private copy of your unsent draft in that browser tab. After a reload in Online or GitHub, choose **Join room** and re-enter your own seat code in the same tab. In Direct, resume the host checkpoint or join that campaign again with a fresh invite in the same tab. Both players need the updated game for Direct draft recovery. GitHub players must also re-enter their own token. The current draft reopens for review. The game never submits it automatically.

This is temporary recovery. Leaving the game, clearing the plan, a successful lock, or switching seats, campaigns or months clears the draft. Closing the tab can erase it. It cannot follow you to another browser. The tab record contains encrypted instructions and no password, token or seat key. It stays separate from local saves and host backups.

Recovery needs browser session storage and Web Crypto. Both work in supported browsers on localhost, HTTPS and the downloaded game file. A plain HTTP page on a LAN may lack encryption support. If the game warns that recovery is unavailable, keep that window open until you receive a receipt.

## Confirm before the clock starts

In Online or GitHub setup, open **Turns** and check **Wait for every player to confirm before starting the clock**. This optional lobby displays seats, banks, deadlines and the saved campaign rules. Each active player presses **Confirm settings** once. The monthly clock starts at the last confirmation in a hosted room. On GitHub, the host must check the room after all seats have confirmed. This confirmation is separate from locking a monthly plan. Choose **Enter campaign** when the lobby is complete.

Lobby rules are fixed. If everyone wants different settings, create a new room before playing. Leave with a copy of your private seat code. **Save code** downloads it as plain text. Anyone with that file can control the seat. Use only a private device.

## Recall a submitted plan or vote for a rematch

The host can enable **Turns → Allow players to recall a locked plan before settlement** in Online and GitHub games. It starts off. Open the connection button and choose **Recall my plan** to reopen your own instructions before the month settles or the deadline and grace period expire. Wait for the success message. Review the returned draft and lock it again. Recalling never extends the timer. If an update wins the race, check the room and the latest report before trying again.

GitHub keeps earlier encrypted files in repository history. A successful recall changes which order file is eligible for settlement. A plan already locked inside a restored GitHub backup remains committed. New orders in that room follow the recall rule.

After the final report, every human seat can choose **Vote for a rematch** in the connection dialog. Save the final outcome first. Votes are final. When all human seats agree, the same room starts over with its original rules, seed and seat codes. The GitHub host must reopen or check the room to process all votes. A split vote leaves the completed game in place. Start a new room for different settings.

## Back up or rehost a private campaign

1. Open the connection button in the game. Only the host can choose **Backup → Download private backup**. Ask everyone to wait while you export. An order arriving during the backup may be absent. The original room and its timer continue running.
2. Keep the JSON private. It contains every bank’s books and every locked plan at the time of export. It excludes seat credentials and GitHub tokens. **Open save** starts an independent offline Pass & Play copy.
3. To continue online, choose **Online** or **GitHub**, then **Create room → Restore**. Supply your trusted backup, or an unfinished Core IIII Pass & Play save with at least two human seats and no unsubmitted draft. The file must be smaller than 16 MB. Rehosting uses the saved month, rules, banks and locked plans. It sends all seats’ private information to the selected host.
4. Check the seat and locked-plan counts, then choose **Rehost saved campaign**. Share fresh invitations privately. Old codes still refer to the original room. All active players must confirm the restored rules before the timer starts. Completed orders carry over automatically. The two rooms remain independent, so agree which one to continue.

## Hosted room or LAN

On Windows, double-click **OPEN_LAN_GAME.bat** from the extracted project. Press Enter for this computer only, or choose the number next to a trusted private IPv4 address. Open the printed address in a browser on each participating device. Leave the launcher open for the duration of play. Press Ctrl+C to stop. The launcher leaves your firewall and router settings unchanged.

To start manually, use Node 24 or later and build the portable file if necessary. No extra packages are required.

```powershell
node build.cjs
node server.cjs
```

Open [the local game](http://127.0.0.1:8765). By default this runs on your own computer only. Run the service on a reachable private network address for LAN guests. For example, if your computer uses 192.168.1.50 on a trusted LAN, use the following command and open the game at http://192.168.1.50:8765 on both computers.

```powershell
node server.cjs --host 192.168.1.50 --port 8765
```

1. Select the hosted mode, choose the number of banks and human seats, and choose turn limits. Approve your settings to create the room. Use an address the guests can reach.
2. Copy your private resume code and each guest's separate invite somewhere safe. Send each guest only their own code. A code grants access to that seat. Guests can use the invitation to join and resume from the same hosted game address.
3. Enter the campaign. The room button shows the number of submitted orders. Open it to get your current month's deadline, refresh the room or recover an invitation while the original host session is open.
4. To return later, open the game from the room server, choose the hosted join option and paste your original seat code. Returning players see only their own resume code. Losing every copy of a seat code prevents reconnecting as that player.

**Timers.** Without lobby confirmation the first timer begins at creation. A zero deadline or the wait rule keeps the room open until everyone submits. The service applies configured absences when the grace period ends. Restarting after downtime processes one overdue month and grants a new full interval for the next. Previously accepted decisions always take priority. The server checks timers every five seconds and also checks when a player contacts a room. If no humans remain active, the original host can watch the next AI month from the connection dialog.

**Storage.** The service stores one current room file per campaign under the current user's `.branch-wars-iiii` folder. To choose another private directory, use `--data "D:\Private\BranchRooms"`. Keep it outside the game distribution. Stop the service before backing it up. Start only one writer per directory. A room file contains all private books and submitted orders, along with digests of the seat codes. Keep backups restricted to trusted room operators. A failed write leaves the previously saved turn in place. If a connection drops during submission, reopen the room before sending a different order.

**Scope.** The included service is for a trusted private group. Anyone reaching its API can create rooms. The built-in listener speaks HTTP. Use a protected HTTPS service for remote players. No public endpoint, hosting subscription, internet port or server access policy is provisioned. The game does not set up a personal hosting service for unrelated groups.

## GitHub Repository Link

1. Choose a dedicated private repository with an initialized default branch. Each participant needs their own GitHub access and permission to read and write repository contents. This mode uses GitHub.com and writes campaign messages directly on the default branch.
2. Choose GitHub mode, set up the campaign and enter `owner/repository` or the GitHub repository URL and your personal token. Use a token restricted to this repository with Contents read and write. Never share a token. The token stays with that browser session in memory.
3. Keep the host's own private resume code. Give each player only their own seat code. To join or resume, select GitHub and the join option, then enter the code and the player's own token.
4. Guests can submit while the host is away. Wait for the repository acknowledgement before closing. The host should keep the game open or return periodically to check the orders. If a guest closes the browser after submitting, the host can still settle their accepted plan.

**Interrupted GitHub submissions.** Rejoin in the same tab if you refresh during a submission. An accepted order appears locked. An unsent order can reopen as a draft. Review and lock it again to retry.

The browser checks the repository roughly every 20 seconds while a session is active. GitHub holds a versioned campaign record, per-seat views, and one locked order file per participant under `branch-wars-iiii/<room>/`. The host uses the repository's previous file revision to publish a new result. A stale host tab reloads the winner of a concurrent update. A private seat code contains the key to its view and orders. Web Crypto protects the private data. The designated host has the full campaign including private books and all submitted decisions. Play with trusted people. Collaborators with write access could delete or roll back repository files, and the repository history exposes activity times and seat identifiers.

An unavailable host delays settlement. If a deadline passes with the host away, the next host sync uses the orders available then, applying the configured absence behavior to missing seats. Repository permissions, writes blocked by branch rules, provider limits and very long campaigns can interrupt sync. Reopen with the same code after resolving the problem. When access expires, leave and rejoin with a replacement token. The game does not automatically migrate a previous version's room.

## Direct peer

[Open the illustrated pairing and recovery guide](visual-guide/Direct-Play.html).

Two people can play alongside AI banks. Both devices must have a working browser-to-browser WebRTC route. There is no relay or account. The host processes turns, so keep the host window open. Choose the same build on both devices and share codes privately with someone you trust. A code can reveal network details and grant access to the guest seat.

### Pair with private codes

1. Both players open **Direct**. The host configures the campaign and selects **Host game**. The game checks for a local route and prepares an invite.
2. The host chooses **Copy invite** and sends it privately. The guest chooses **Join game**, pastes the invite and selects **Make reply**.
3. The guest chooses **Copy reply** and sends it back. The host pastes that reply and chooses **Connect**. The map opens for each bank.
4. If either player needs a replacement, select **New invite** on the host and repeat the exchange. A reply works only with its matching invite. Save code downloads a private text copy for transfer. It is not a permanent seat key.

Direct accepts pasted line breaks. A guest can still reply to an older BW4 Direct invite. Use the latest build on both devices for short codes, chat and draft recovery. Other room types retain their own BW4 codes.

If Direct finds no usable local route, try another browser or check the local network before selecting **Retry**. If the host has already pasted the reply, wait for the connection message. The host sees troubleshooting help after about 12 seconds and the guest after 45 seconds. Guest Wi-Fi isolation or browser restrictions can prevent direct connections. **Hosted room** opens Online setup for a running Branch Wars server. It does not upload or transfer a campaign.

### Play and reconnect

The connection button shows the link state and how many active players have locked a plan. Open **Room** to see the two banks and whose plan is still open. **Away** means the other page is hidden. An unsteady link can recover. Only the host’s receipt confirms a lock. **Chat** keeps up to 60 messages in each window. Chat disappears on reload and stays out of backups and the folder.

If the link drops, open the connection button on each device and choose **Rejoin**. The host sends a fresh invite and the guest returns a new reply. Leave the campaign open while reconnecting. The game preserves unfinished work in memory, and a matching encrypted tab draft can also recover after refresh. A locked plan stays locked. The game never submits a recovered draft automatically.

After reloading, the host chooses **Direct → Resume** and picks a saved campaign. The guest uses **Direct → Join game**. The host can use **Checkpoint** in the connection window to name the campaign. This browser keeps separate local checkpoints for different campaigns, including the old single host save. Avoid running the same campaign in two host tabs. The host checkpoint contains both players’ books and locked orders. Keep this profile private. Download a private **Backup** before moving the file, changing browsers or clearing storage.

### Optional shared folder

On supported browsers, both players can choose **Use shared folder** in place of copying codes. Grant read/write access to the same dedicated directory, shared only by these two players. Use one directory per game. The two BranchWars-Direct JSON files exchange one-time connection details. No chat, bank books or orders go into them. Connected games retire the codes. Files from an interrupted exchange can remain, so keep the folder private.

Leave both pages open for automatic reconnection. After a reload or permissions change, choose the folder again. If needed, choose **Retry** or return to manual codes. This option still needs a direct network route. It cannot advance turns while the host is away.

## Verification

Run `node --test tests/net.cjs tests/network43.cjs`. Tests use ephemeral loopback ports, a private temporary folder and an in-memory repository. They cover order receipts, private views, deadline grace, unattended turns, storage across restarts, closing the guest after submission, lost responses, concurrent publication, lobby deadlines, host-only backup export, fresh invitations on rehosting recovery of a pending order, recall racing settlement and unanimous rematches. The repository tests make no GitHub requests. A real multi-account repository rehearsal and an external network deployment require separate verification.
