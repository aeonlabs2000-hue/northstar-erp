# Northstar ERP demo

This is a small full-stack demo: a responsive HTML/CSS/JavaScript front end, a Node.js API, and JSON file storage. Node 20 or newer is required; there are no third-party dependencies.

The `Dockerfile` is ready for Cloudish builds. It listens on port 3000 and stores state under `/app/.runtime`; attach a persistent volume at `/app/.runtime` to keep requests and decisions across container restarts.

## Run it

1. Open a terminal in this folder.
2. Run `npm start`.
3. Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

The server binds to `0.0.0.0` so other devices on the same trusted LAN can reach it. Open `http://<this-computer-LAN-IPv4>:3000` on those devices (for example, `http://192.168.1.10:3000`). Keep it on a trusted private network; it has no user accounts or access controls. It creates `.runtime/erp-data.json` on first run and saves new requests and approval decisions there. Back up that file if you want to retain the demo data. Remove it to restore the sample dataset.

Windows Firewall may block inbound LAN connections. If the page does not open from another device, run this in an elevated PowerShell window, changing the subnet if your LAN uses a different one:

```powershell
New-NetFirewallRule -DisplayName 'Northstar ERP private LAN TCP 3000' -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000 -RemoteAddress 192.168.1.0/24
```

The connected actions are request creation and approve/return decisions. Dashboard values and module lists that are not part of those workflows remain illustrative sample data. This demo has no user accounts, authorization, database engine, or external integrations, so keep it on the local machine and use sample data only.
