import { GitBranch } from "lucide-react";

import type { BranchesAndRemotes, CommitLabel, GraphRow } from "../commands/api";
import { Menu, type MenuItem } from "../ui/Menu";
import {
  commitsOnlyOn,
  deleteItems,
  localCheckOut,
  localTracking,
  remoteBranchNamed,
  resetItems,
  submenu,
  tagItems,
  tagRemote,
  upstreamOnRemote,
} from "./branchMenus";
import type { BranchActions } from "./useBranchActions";
import type { CommitActions } from "./useCommitActions";

interface Props {
  /** The commit selected in the Commit graph. */
  commit: GraphRow;
  actions: BranchActions;
  /** The branch checked out, if the Commit graph has read the commit it's on. */
  currentBranch: string | null;
  /** The commit's own actions: tags, cherry-pick, revert, reset and copying. */
  more?: CommitActions | null;
  /** The branches and remotes, as last read, for which branches are on a remote too. */
  refs?: BranchesAndRemotes | null;
}

/**
 * What can be done at a commit in the Commit graph, for its Branch menu and
 * the menu a right click opens on it, grouped as GitKraken's are (ADR
 * 0034): checking the commit out; the Branch submenu, with a new branch at
 * it and renaming and deleting each branch whose Label it carries, here,
 * on its Upstream's remote, or both; resetting the current branch to it,
 * reverting and cherry-picking it, and changing its message; the Tag
 * submenu, with a tag at it and renaming and deleting each tag it carries,
 * here, on a remote, or both; checking out and merging each branch whose
 * Label it carries; and copying its ID and message. A remote-tracking
 * branch's Label checks it out as a local branch, merges it, or deletes it
 * on its remote, with the local branch tracking it or alone.
 */
export function commitActions(
  commit: GraphRow,
  actions: BranchActions,
  currentBranch: string | null,
  more: CommitActions | null = null,
  refs: BranchesAndRemotes | null = null,
): MenuItem[] {
  return commitItems(commit, actions, currentBranch, more, refs, commit.labels, true);
}

/**
 * What a right click on one of a commit's Labels offers, or Shift+F10 on
 * it: that Label's own actions first, as {@link commitActions} has them,
 * then the commit's, its submenus renaming and deleting only that Label.
 */
export function labelActions(
  commit: GraphRow,
  label: CommitLabel,
  actions: BranchActions,
  currentBranch: string | null,
  more: CommitActions | null = null,
  refs: BranchesAndRemotes | null = null,
): MenuItem[] {
  const own = labelItems(label, actions, into(currentBranch), refs);
  const rest = commitItems(commit, actions, currentBranch, more, refs, [label], false);
  return own.length === 0 ? rest : [...own, { kind: "separator", id: "commit" }, ...rest];
}

/** The current branch, as a menu item names it. */
function into(currentBranch: string | null): string {
  return currentBranch === null ? "the current branch" : `“${currentBranch}”`;
}

/**
 * Renaming and deleting the branches whose Labels are among `labels`, for
 * the Branch submenu, each named if there's more than one. A local branch
 * and the remote-tracking branch that's its Upstream are deleted together,
 * so a remote-tracking branch whose local branch is there too isn't offered
 * again.
 */
function branchItems(actions: BranchActions, refs: BranchesAndRemotes | null, labels: readonly CommitLabel[]) {
  const branches = labels.filter((label) => label.kind !== "tag" && label.kind !== "head");
  const named = branches.length > 1;
  const local = new Set(
    branches.filter((label) => label.kind === "branch" || label.kind === "currentBranch").map(({ name }) => name),
  );
  return branches.flatMap((label): MenuItem[] => {
    const { name } = label;
    if (label.kind === "remoteBranch") {
      const onRemote = remoteBranchNamed(refs, name);
      if (onRemote === null) return [];
      const tracking = localTracking(refs, onRemote);
      if (tracking !== null && local.has(tracking.name)) return [];
      return deleteItems(actions, tracking, onRemote, name, named);
    }
    const branch = refs?.local.find((each) => each.name === name);
    return [
      {
        kind: "action",
        id: `rename:${name}`,
        label: named ? `Rename branch “${name}”…` : "Rename branch…",
        onSelect: () => actions.rename(name),
      },
      ...deleteItems(
        actions,
        { name, current: label.kind === "currentBranch" },
        branch ? upstreamOnRemote(branch, refs) : null,
        name,
        named,
      ),
    ];
  });
}

/**
 * {@link commitActions}, its submenus renaming and deleting only `labels`
 * among the commit's Labels, and, with `sections`, each branch's own
 * actions after them.
 */
function commitItems(
  commit: GraphRow,
  actions: BranchActions,
  currentBranch: string | null,
  more: CommitActions | null,
  refs: BranchesAndRemotes | null,
  labels: readonly CommitLabel[],
  sections: boolean,
): MenuItem[] {
  const onto = into(currentBranch);
  const start = { id: commit.id, shortId: commit.shortId, summary: commit.summary };
  const isHead = commit.labels.some((label) => label.kind === "head" || label.kind === "currentBranch");
  const items: MenuItem[] = [];
  if (!isHead) {
    items.push({
      kind: "action",
      id: "checkOutCommit",
      label: `Check out commit ${commit.shortId}…`,
      onSelect: () => actions.checkOutCommit(start),
    });
  }
  items.push(
    ...submenu("Branch", commit.id, [
      {
        kind: "action",
        id: "new",
        label: `New branch at ${commit.shortId}…`,
        onSelect: () => actions.create({ kind: "commit", commit: start }),
      },
      ...branchItems(actions, refs, labels),
    ]),
  );
  if (more !== null) {
    items.push(...resetItems(more, start, commit.shortId, onto, isHead, commit.id));
    items.push({ kind: "action", id: "revert", label: `Revert commit ${commit.shortId}`, onSelect: () => more.revert(start) });
    items.push({ kind: "action", id: "reword", label: "Edit commit message…", onSelect: () => more.reword(start) });
    if (!isHead) {
      items.push({
        kind: "action",
        id: "cherryPick",
        label: `Cherry-pick commit ${commit.shortId} onto ${onto}`,
        onSelect: () => more.cherryPick(start),
      });
    }
    const tags = labels.filter((label) => label.kind === "tag");
    const remote = tagRemote(refs);
    items.push(
      { kind: "separator", id: "tags" },
      ...submenu("Tag", commit.id, [
        { kind: "action", id: "tag", label: `New tag at ${commit.shortId}…`, onSelect: () => more.tag(start) },
        ...tags.flatMap(({ name }) => tagItems(more, name, remote, name, tags.length > 1)),
      ]),
    );
  }
  if (sections) {
    for (const label of labels) {
      const own = labelItems(label, actions, onto, refs);
      if (own.length === 0) continue;
      items.push({ kind: "separator", id: `${label.kind === "remoteBranch" ? "remote" : "local"}:${label.name}` });
      items.push(...own);
    }
  }
  if (more?.copyId && more.copyMessage) {
    const { copyId, copyMessage } = more;
    items.push(
      { kind: "separator", id: "copy" },
      { kind: "action", id: "copyId", label: "Copy commit ID", onSelect: () => copyId(start) },
      { kind: "action", id: "copyMessage", label: "Copy commit message", onSelect: () => copyMessage(start) },
    );
  }
  return items;
}

/**
 * One Label's own actions, besides renaming and deleting it, which the
 * Branch and Tag submenus have: a local branch's checking out and merging
 * into the current branch; a remote-tracking branch's checking out as a
 * local branch and merging.
 */
function labelItems(
  label: CommitLabel,
  actions: BranchActions,
  onto: string,
  refs: BranchesAndRemotes | null,
): MenuItem[] {
  const { name } = label;
  const items: MenuItem[] = [];
  if (label.kind === "branch") {
    items.push(
      {
        kind: "action",
        id: `checkOut:${name}`,
        label: `Check out “${name}”`,
        onSelect: () => actions.checkOut({ kind: "local", name }),
      },
      {
        kind: "action",
        id: `merge:${name}`,
        label: `Merge “${name}” into ${onto}…`,
        onSelect: () => actions.merge({ kind: "local", name }),
      },
    );
  } else if (label.kind === "remoteBranch") {
    const target = localCheckOut(refs, name);
    if (target?.kind === "localAt") {
      items.push({
        kind: "action",
        id: `moveTo:${name}`,
        label: `Check out “${target.name}” at “${name}”`,
        onSelect: () => actions.moveTo(target.name, name, commitsOnlyOn(refs, target.name, name)),
      });
    }
    items.push(
      {
        kind: "action",
        id: `checkOutRemote:${name}`,
        label: `Check out “${name}” as a local branch`,
        onSelect: () => actions.checkOut({ kind: "remote", name }),
      },
      {
        kind: "action",
        id: `mergeRemote:${name}`,
        label: `Merge “${name}” into ${onto}…`,
        onSelect: () => actions.merge({ kind: "remote", name }),
      },
    );
  }
  return items;
}

/** The Commit graph's Branch menu, for the selected commit: {@link commitActions} behind a button. */
export function CommitBranchMenu({ commit, actions, currentBranch, more = null, refs = null }: Props) {
  return (
    <Menu
      label={
        <>
          <GitBranch aria-hidden="true" className="button-icon" />
          Branch
        </>
      }
      ariaLabel={`Branch actions for commit ${commit.shortId}`}
      items={commitActions(commit, actions, currentBranch, more, refs)}
    />
  );
}
