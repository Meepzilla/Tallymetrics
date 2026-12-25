# Goal bank IDs: how they stay stable

`import-goal-bank.py` gives each goal in the bank a `bankId` (`bank-NNNN`). Purposes and activity ideas
(`details.json`), wording updates and reviewed goal types are all matched by that ID, so it must always mean the
same goal. It comes from a stored list of names, never from the goal's row in the CSV.

## The mapping

`src/lib/goal-constants/goal-bank-ids.json` is a JSON object of goal name to bankId. It is the source of truth: never
delete it, commit it with the import's other outputs every time, and edit it by hand only to reconcile a rename (below).

- A goal whose name is in the mapping keeps its bankId, whatever order the CSV's rows are in.
- A new goal gets the next unused number, one past the highest ever handed out.
- A name missing from the current CSV keeps its entry. IDs are never reused, so a goal that disappears and later
  returns gets its own ID back, and a new goal never inherits a removed goal's update history.

If the file is missing, the script rebuilds it from the names and IDs in `goal-bank.json`. That loses the entries of
goals no longer in the bank, so restore it from git instead.

Do not use `docs/goal-bank-review.csv` in place of the original CSV. It lacks the Purpose and activity columns, and
some names in the bank can't be worked out again from its goal texts.

## Renames

A goal whose name changes looks like one goal removed and another added.

- Known renames keep their ID. When a new name is the "to" of an entry in `goal-bank-renames.json`, its "from" name is
  in the mapping, and the "from" name is not in the current CSV, the ID moves to the new name.
- Other likely renames are flagged, never guessed. When a name vanishes and a similar one appears in the same run (the
  same ending in brackets, or a long shared beginning), the review CSV gains a `SUSPECTED RENAME` row naming the pair.
  The new name has already been given a new ID, so if they are the same goal, move the old name's bankId to the new
  name in `goal-bank-ids.json` and run the import again.

## Writing the files

Every output is built in memory, then written to a `.tmp` file and swapped in with `os.replace`, one file at a time.
The mapping is written last. If a run stops before that, the previous mapping is still in place, and running the
import again gives the same IDs.

## Test

`python3 scripts/test_import_goal_bank.py` runs the script in a temporary directory and checks that IDs stay the same
when goals are removed, added and reordered.
