# Señuelo developer guide

Choose **Run order 84** on the [homepage](https://blog.ignaciobrasca.com/senuelo/). See what support, finance and the notification worker receive when a customer asks for another pickup text. The example uses fictional data and sends no message.

## Run the phone example

Save [`workflow.mjs`](https://blog.ignaciobrasca.com/senuelo/workflow.mjs) and [`senuelo.mjs`](https://blog.ignaciobrasca.com/senuelo/senuelo.mjs) in one folder. In that folder, use Node.js 22 or later.

```sh
node workflow.mjs order
```

The report shows $120. The queue carries order 84. The worker recovers `+12025550142`. Trying ID 85 or removing a row returns no value. [Read the program](https://github.com/Warkanlock/senuelo/blob/main/site/src/workflow.ts).

## Choose an interface

[Install the current examples](https://blog.ignaciobrasca.com/senuelo/#start) for v2. The tagged `v1.0.0` libraries use the older fixed-count format. The [standalone CLI](Command-line.md#install-the-cli) has its own release.

- **Use a packed record** with [JavaScript](Examples.md#javascript), [Python](Examples.md#python), [Rust](Examples.md#rust), [Shell](Examples.md#shell) or [C](Examples.md#c).
- **Try a billing email** with the [SQLite tutorial](Getting-started.md). Compare the [SQLite](Examples.md#sqlite) and [PostgreSQL](Examples.md#postgresql) read transactions.

## Choose a task

- [Decide which actor needs the value](Use-cases.md) or [run six workflows](Use-cases.md#run-the-six-presets).
- [Choose decoys](Choosing-decoys.md), [compare layouts](Storage.md#choose-a-layout) or [migrate a fixed-count record](Storage.md#migrate-a-fixed-count-record).
- [Keep branch keys separate](Key-management.md#keep-branch-keys-independent), [rotate a key](Key-management.md#rotate-one-field) or [rehearse key recovery](Key-management.md#recover-a-lost-master-key).
- [Test an integration](Integration-checks.md), [troubleshoot](Troubleshooting.md) or [download the offline kit](https://blog.ignaciobrasca.com/senuelo/spec/senuelo-spec.zip).

## How it works

The order holds a random reference. The writer saves four encrypted entries in a second table. The worker authorizes the job, finds the rows with its key and verifies the whole group before returning one number.

```mermaid
flowchart LR
    Input["One phone number"] --> Write["encrypt with three phone decoys"]
    Write --> Ref["Random reference"]
    Write --> Rows["Four encrypted rows"]
    Ref --> Read["recover"]
    Rows --> Read
    Key["Service key"] --> Write
    Key --> Read
    Read --> Value["One verified number"]
```

## Who sees what?

Finance can read the ID and amount. An orders export may include the reference. A full database copy adds the encrypted entries. Only the authorized worker needs the number. [Try three PostgreSQL logins](Storage.md#try-separate-postgresql-logins).

## Follow one field

Open the [editable sample](https://blog.ignaciobrasca.com/senuelo/#demo) in a fresh tab. Choose **Recover value**, then **Trace the encrypted rows**. **Key lookup** highlights four of eight rows. **Database copy** removes the service annotations. [Trace a billing email](How-it-works.md) to see how the same approach works in SQLite.

**Continue in guides** saves the encrypted sample and temporary key in that tab. Same-origin scripts can read both. Use sample data only. **Reset sample** clears both and restores order 84.

## Why decoys?

Three fictional numbers hide the position of the original among four encrypted entries. [Compare the cost](https://blog.ignaciobrasca.com/senuelo/guides.html#decoy-costs). Decoys have [no proven confidentiality advantage](https://blog.ignaciobrasca.com/senuelo/spec/#84-limits) over one padded, authenticated ciphertext.

## Where the design fits

Use a reference for a known row and field of up to 253 bytes. A reference cannot answer a search by phone number. [Compare simpler alternatives](https://blog.ignaciobrasca.com/senuelo/guides.html#alternatives).

## How safe is it?

**Alpha, awaiting independent review.** The [threat model](https://blog.ignaciobrasca.com/senuelo/spec/#threat-model) covers one database copy without the key. Counts and sizes stay visible. Queries can reveal groups. A full restore can bring back an older value. Keep keys outside the database and [report concerns privately](https://github.com/Warkanlock/senuelo/blob/main/SECURITY.md#report-a-concern).
