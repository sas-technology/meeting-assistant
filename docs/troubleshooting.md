---
---

# Troubleshooting

Fixes for the problems T&I has seen. For everyday questions see [Support](support).

## "Couldn't load today's schedule … no permission to call calendar.events.list"

The add-on has not been granted access to your calendar yet, or the grant is out of date. This
usually follows a new version or a move to a new Google Cloud project.

1. Reload Google Calendar and open the add-on. If Google asks for permission, approve every item.
2. If it still shows the error, remove the add-on and add it again from the Marketplace, then
   approve the permissions when asked.
3. Still stuck? Tell T&I the version number from **⋮, About**.

### For the owner (Apps Script)

1. In the Apps Script editor, run the `authorize` function and approve every scope.
2. If it persists: **Deploy, Test deployments**, choose **Uninstall**, then **Install**. Reload
   Calendar and approve.
3. Check the Google Cloud OAuth consent screen is **Internal**, and that **Marketplace SDK, App
   Configuration, OAuth scopes** matches the scopes in `src/appsscript.json` exactly.

## The add-on is not in the side panel

Reload Calendar. If it is still missing, ask IT whether it has been installed for your group
([Marketplace and IT setup](marketplace)).

## Events are not coloured

Open **⋮, Recolour events**, then **⋮, Turn automation on**. Check your categories and rules in the
[Rules sheet](rules).

## The Campus access card says it is not set

The visitor-pass address is a Script property and has not been set. Ask T&I.

## A new version does not show up

Releases are pushed to Apps Script by the shared EdTech account, and the **Add-on** deployment
must point at the new version (**Deploy, Manage deployments**). See [Development](development).
