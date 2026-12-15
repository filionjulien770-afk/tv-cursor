# TV Cursor (TizenBrew module)

A remote-controlled cursor for any website on a Samsung TV, with a home menu to pick a site.

| Key | Action |
|---|---|
| Arrows | Move the cursor (hold to go faster) |
| OK or 5 | Click |
| Back | Previous page |
| 2 / 8 | Scroll up / down |
| 4 / 6 | Scroll a row left / right |
| 0 | Home menu: pick a site or type an address |
| 1 | Show / hide help |
| 3 | Cursor on / off (for sites that already work with the remote) |
| Play/Pause, FF, Rewind | Control the video |

## Change the sites in the menu
Edit the `SITES` list at the top of `cursor.js`. Each line is:
`{ name: 'Name', url: 'https://...', color: '#hexcolor' },`

## Install
TizenBrew > Add Module > GitHub Module > `YOUR-USERNAME/tv-cursor`
