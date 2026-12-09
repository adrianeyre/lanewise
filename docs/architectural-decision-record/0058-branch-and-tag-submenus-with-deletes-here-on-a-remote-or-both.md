# Branch and Tag submenus, with deletes here, on a remote, or both

A branch's menu, in the Commit graph and the Branches & remotes Widget, listed a new branch, renaming and up to three deletes among its other items. A tag's listed only Delete tag, which deleted it here alone: a tag pushed to a remote could only be deleted there from a terminal. The owner asked for a tag to be deleted here, on its remote or both, as a branch already could (ADR 0039), and for the new, rename and delete items to be grouped under one item each.

## Branch and Tag submenus

Each menu that starts, renames or deletes a branch or a tag has a **Branch** submenu and a **Tag** submenu, using `Menu`'s submenus, which open by →, Return or the pointer:

- **Branch**: New branch at or from it…, Rename branch…, Delete local branch, Delete *origin* branch… and Delete both branches…, each that there is. The current branch can't be deleted here, so it only has its remote's; a remote-tracking branch is renamed nowhere, and deleted with the local branch tracking it, if one does.
- **Tag**: New tag at it…, Rename tag…, Delete local tag…, Delete *origin* tag… and Delete both tags….

*origin* is the remote's own name. Checking out, merging, resetting and the rest stay where they were, as items of their own: merging is used too often to sit one level down. A commit carrying more than one branch's or tag's Label names it in each of its items, such as Rename branch “main”…; carrying one, it doesn't. A right click on one Label offers only that Label's items in its submenus. A local branch and the remote-tracking branch that's its Upstream, both on the commit, are deleted from the local branch's items alone, so none is offered twice. `app/src/repository/branchMenus.ts` builds the items both the Commit graph and the Widget use.

## A tag deleted on a remote

`deleteRemoteTag` runs `git push --porcelain -- <remote> :refs/tags/<tag>` in `core/src/remote.rs`, the same code that deletes a branch on its remote (ADR 0039), so the user's own credential helpers and SSH setup sign in, a Sign-in Failure is told as for a push, and the remote's refusal, as for a tag it protects, is shown in its own words. The tag here is left alone: Delete both tags… deletes it on the remote first, then here with `deleteTag`, so a remote that refuses leaves both.

A tag has no Upstream, so the remote it's deleted on is the one a push goes to by default: `origin` if there is one, or else the first remote. With no remote, only Delete local tag… is offered. Lanewise doesn't ask the remote whether it has the tag before offering to delete it there, which would mean reaching the network to open a menu. A remote without it says so, and Lanewise says there was nothing to delete there.

A delete on a remote asks first, focus starting on keeping it, since it goes for everyone who uses the remote.

## Considered options

- **Delete branch and Delete tag submenus, with new and rename left where they were.** Built first, then replaced at the owner's request by the Branch and Tag submenus, which also shorten the menus.
- **A choice of remote for a tag.** Left out: nearly every repository deletes its tags on `origin`. A choice can follow if one is asked for.
