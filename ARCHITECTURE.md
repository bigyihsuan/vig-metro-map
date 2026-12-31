# Architecture

- [Architecture](#architecture)
  - [Units](#units)
  - [Map Document](#map-document)
  - [Infinite Grid](#infinite-grid)
  - [Background Tiles](#background-tiles)
  - [Bullets](#bullets)
  - [Stations](#stations)
    - [Anchor and slots](#anchor-and-slots)
    - [Station Label](#station-label)
    - [Stations with multiple bullets: Thick transfers](#stations-with-multiple-bullets-thick-transfers)
    - [Inter-station Transfers](#inter-station-transfers)
      - [Thin transfers](#thin-transfers)
      - [Dotted transfers](#dotted-transfers)
      - [Blob transfers](#blob-transfers)
      - [Placing Transfers](#placing-transfers)
      - [Editing Transfers](#editing-transfers)
  - [Lines](#lines)
    - [Line Styling](#line-styling)
      - [Striped Lines](#striped-lines)
    - [Line limitations](#line-limitations)
    - [Straight line](#straight-line)
    - [Layers](#layers)
  - [Tools](#tools)
    - [Basic Flow](#basic-flow)
    - [Exiting pop-ups](#exiting-pop-ups)
    - [Manipulators](#manipulators)
      - [Inspect](#inspect)
        - [Inspecting Bullets](#inspecting-bullets)
        - [Inspecting Stations](#inspecting-stations)
        - [Inspecting Lines](#inspecting-lines)
        - [Selecting a group](#selecting-a-group)
      - [Move](#move)
      - [Move Anchor](#move-anchor)
      - [Rotate](#rotate)
      - [Delete](#delete)
    - [Map Elements](#map-elements)
      - [Add Bullet](#add-bullet)
      - [Add Station](#add-station)
      - [Add Transfer](#add-transfer)
      - [Add Blob](#add-blob)
    - [Services](#services)
      - [Turns](#turns)
      - [Big Bullets](#big-bullets)

## Units

All distances in the app are in terms of a constant `u = 48px`.
The padding unit is defined as `p = u/8 = 6px`.

## Map Document

The editable map is a versioned, plain-data document.
Its JSON representation contains metadata, stations and their bullets, line paths, transfers, services and their big bullets, and background tiles.
Elements have stable IDs where they are referenced by other elements; map positions use integer grid coordinates.
A line is stored as the ID of its [service](#services), its color, its [style](#line-styling), its shape (straight, or a 90- or 45-degree turn and which way it starts, or a 135-degree turn and which way both of its legs run), its [layer](#layers), and the IDs of the two bullets it joins,
so it follows them when they move.
A [transfer](#inter-station-transfers) is stored as its kind, the IDs of the bullets it joins, and its trunk if it is thin, or its bend if it is dotted.
A blob is stored as the IDs of the stations it joins instead.
Where a bullet is off the grid, its position is worked out from its station's anchor, not stored.

The document is the source of truth: React SVG is rendered from it,
and the standalone SVG exporter uses the same document rather than serializing the current viewport.
Viewport pan and zoom are editor state, not map content.
The app imports and exports the document as a JSON file. Importing checks the whole file first,
and rejects it if it is malformed, is of a schema version it cannot read, or has lines to missing bullets or of missing services,
or transfers that do not join bullets of different stations.
In files from before services had IDs, a line belongs to the service whose symbol both its bullets have.
Samples are such files too, in `src/sample/`.
Autosaving to local storage is planned, as are the image exports:
PNG export rasterizes the generated SVG, while PDF output uses the browser print dialog.

## Infinite Grid

The application lays on top of an infinte grid of cells.
Elements are placed on the center of cells, except for some bullets of diagonal stations (see [Anchor and slots](#anchor-and-slots)).
Each cell is a square, with side length `u+p`.
(The `p` term is to allow for `p/2` padding on each side of the center.)

Each grid cell may contain the following (any of these may be omitted):

- Background tile (exactly 1)
- Line (any number)
- Station (exactly 1)

## Background Tiles

Each grid cell has a background tile.
By default, it is a blank white tile, representing land.
A background tile can be one of the following:

- Land (default)
- Water
- Park
- Beach

Tiles that are not explicitly set are always land.

## Bullets

Bullets are the most basic component of the map.
Bullets are always found as part of a station.
Bullets are `1u` in diameter.

Bullets contain the following parts:

- Shape (default circle)
- Symbol (always required, may be empty)
- Color (default black)

The shape of a bullet is either a circle or a diamond.

The color of a bullet determines both the color of the bullet, and its outline.

The symbol of a bullet is a single character, and is _always_ required,
however it may be empty to display nothing (e.g. Staten Island Railroad).
The color of the symbol is dependent on the color of the bullet.

| Bullet Color | Background | Outline | Symbol Color |
| ------------ | ---------- | ------- | ------------ |
| Black        | Black      | None(?) | White        |
| White        | White      | Black   | Black        |
| Light Gray   | Light Gray | Black   | Black        |

## Stations

Stations are a group of bullets connected by transfers.
A station must have a name and at least one bullet.
Each bullet in a station records the station's ID, so a bullet knows which station it belongs to.

Stations may only have the following shapes:

- Single
- Line
- L-shape

### Anchor and slots

A station is fixed to the grid by its anchor, which is always on the center of a cell.
The first bullet placed sets the anchor, and it can be moved afterwards with the Move Anchor tool.

A station's bullets sit in slots, counted out from the anchor along the station's line or the arms of its L.
Neighboring slots are always one cell apart, in every direction:

- In a horizontal or vertical station, every slot is the center of a cell.
- In a diagonal station, cells are `sqrt(2)` cells apart, so slots do not line up with them.
  Only the anchor's slot is sure to be on the grid; the others are off it.

Slots are stored as integer grid coordinates, as if they were cells.
In a diagonal station, a slot's position is its offset from the anchor, scaled by `1/sqrt(2)`.

The anchor is one of the station's slots, but need not hold a bullet: it may be in a gap or past an end.
This keeps bullets in line along a diagonal trunk. If the 4, 5 and 6 run together and the express stops are anchored to the 4,
then a local stop with only the 6 is also anchored to the 4's track, with its bullet two slots away.

Since bullets can be off the grid, a bullet does not simply fill a cell.
Two bullets overlap, which is not allowed, when their centers are less than one cell apart.
An "empty" cell or slot below is one where a bullet would not overlap another.

### Station Label

The label of a station is a string of text that may include line breaks.
It may be placed anywhere relative to the station itself, to allow reducing overlaps on the map.
The position of the station label is the horizontal and vertical center of the text.

A label may be hidden, such as when stations joined by a transfer share a name.
This is stored on the station's label, so it applies whichever transfers the station is in, and stays if they are deleted.
A hidden label is not drawn, except as a ghost while one of the manipulation tools other than Inspect is active
(Move, Rotate, Delete, and Move Anchor), where it can be clicked like any other label.

### Stations with multiple bullets: Thick transfers

A station with two or more bullets always has those bullets arranged in a line
(whether horizontally, vertically, or on any 45 degree angle),
or in an L shape (e.g. 161 St-Yankee Stadium).
A "thick" transfer is a black rectangle `1/2 u` wide drawn between
the centers of top-left-most and bottom-right-most bullets.
An L-shaped station has one such rectangle along each arm, from the corner bullet to the end of the arm.
The rectangles are drawn beneath the bullets.

A special case of the "thick" transfer is when a bullet of a station is non-adjacent to the nearest other bullet in the station.
Instead of the thick black line, a thin `1p`-wide black line is drawn instead, similar to the thin inter-station transfer.

### Inter-station Transfers

An inter-station transfer is a line or blob that links together two or more different stations, which may share a name (e.g. 14 St).

There are three kinds:

- Thin: A thin `1p` black line that connects two or more bullets, each of a different station.
- Dotted: A `2p` wide curved dotted black line that connects two bullets of different stations.
- Blob: A white blob with black outline that surrounds all bullets in the stations.

All inter-station transfers by default show all stations' labels.
Station labels may be hidden in the transfer's inspector:
each station in it has an eye button, open while its label is shown and struck out while it is hidden.
Another eye button above the list hides all of the transfer's labels, or shows them all if they are all hidden.

Transfers are drawn above lines and big bullets, and beneath stations.
Add transfers by activating the "Add Transfer" tool in the sidebar, which has a button for each kind of transfer.

#### Thin transfers

A thin transfer consists only of horizontal and vertical lines.
It has a trunk, which is one straight line, and each of its bullets is joined to the trunk by a leg at a right angle to it.
A bullet that is on the trunk needs no leg. This covers every shape on the MTA map:

- Straight: both bullets are on the trunk (e.g. Whitehall St-South Ferry).
- L: one bullet is on the trunk, and the other has a leg (e.g. Franklin Av-Botanic Garden).
- U: the trunk goes around what is between the bullets, and both have a leg on the same side of it (e.g. 14 St-6 Av).
- Branches: every bullet after the first two has a leg off the same trunk (e.g. the L at 14 St-6 Av).

Where the end of the trunk turns into a leg, the corner is a quarter circle of radius `1/2` cell, so that it turns within one tile.
It is smaller where there is no room for that. Where a branch meets the trunk between its ends, it is a T with sharp corners.

The trunk is stored as its direction and how many cells it is from the transfer's first bullet.
Moving the first bullet therefore takes the trunk along, and moving another bullet only changes that bullet's leg.
Rotating all of a transfer's stations by 90, 180 or 270 degrees turns the trunk with them. At other angles it keeps its direction.

A transfer of any kind cannot join two bullets of the same station, nor only bullets that another transfer already joins.
A chain of stations (e.g. World Trade Center) is made of several transfers.
Deleting a bullet takes it out of its transfers, and a transfer left with one bullet is deleted.

#### Dotted transfers

A dotted transfer (e.g. Lexington Av/63 St-59 St, or Junius St-Livonia Av) is an arc of a circle between exactly two bullets. It has no branches.

Its curve is stored as its bend: the angle between the way it leaves its first bullet and the straight line to its second, in whole degrees.
At 0 it is straight, and at 90, the most to either side, it is a half circle.
The bend goes by where the bullets are, so the arc keeps its shape when they are moved or rotated, at any angle.

The dots are `2p` in diameter with gaps of about the same width, evenly spaced from just outside one bullet to just outside the other.

#### Blob transfers

A blob transfer surrounds every bullet of two or more whole stations, including bullets that are added to them later.
Its `1/2p` black outline is `1p` away from the bullets, and its inside is white (TODO: base tile background).
Its ends and outer corners are round, and its inner corners are rounded as far as there is room.
It is drawn over thin and dotted transfers, which therefore end at its edge (e.g. Times Sq-42 St).
A station is in at most one blob.

The shape is worked out from where the stations are, not stored. It is drawn along a spine through all of their bullets.
The bullets of each station are joined as they are by its thick transfers. The stations are then joined one after another, each time by the first of these that is possible,
and the shortest one of its kind:

1. Straight, on along the row of bullets of either station (e.g. 14 St-Union Sq), horizontally, vertically or at 45 degrees. A station with one bullet may be joined in any of these directions.
2. A branch at a right angle to the spine so far (e.g. the A C at Fulton St).
3. Straight, across the rows of both stations.
4. With a 45-degree turn.

Bullets that are up to half a cell out of line are still joined straight, at a slight slant (e.g. Jackson Hts).

#### Placing Transfers

Thin and Dotted transfers link between bullets; when these are selected the user clicks between bullets to create the transfer
(see [Add Transfer](#add-transfer)).

Blob transfers work on entire stations; the user clicks on any bullet or the label of each station, and the transfer works on all bullets of the station
(see [Add Blob](#add-blob)).

#### Editing Transfers

The station transfer inspector may be viewed by inspecting any station that has the transfer, then clicking the transfer listing in the sidebar,
or by inspecting the transfer itself on the map.

It allows the user to change the trunk's direction, which also puts the trunk back on the first bullet, and to move the trunk by one cell at a time.
For a dotted transfer, it has a slider for the bend instead, and no button to add a branch.
It lists the bullets that the transfer joins, and has buttons to add a branch and to delete the transfer.
For a blob, it lists the stations instead, and has buttons to add a station and to delete the transfer.

## Lines

Lines are colored paths connecting bullets.

### Line Styling

Each line is exactly `1u` wide (matching the diameter of a bullet). Lines have:

- a color,
- a style: solid (the default) or [striped](#striped-lines),
- a round endcap that is `1u` in diameter,
- and a `1p` white (TODO: base tile background) outline on the outside. This outline may overlap other line's outlines.

Lines are drawn beneath all stations. Where lines cross, the one on the higher [layer](#layers) is on top, or the later one if they share a layer.
Lines on the same layer that meet at a bullet are drawn together, with their outlines beneath all of their colors,
so that one line's outline does not cut into the other.
Where lines on different layers meet at a bullet, the higher one's outline does not cut into the lower one either:
around the bullet, the lower one is drawn again over that outline, beneath the higher one's color.
Farther from the bullet the higher one's outline is kept, so it sets the lines apart where they run side by side.
If both leave the bullet in the same direction, it is kept all the way.

#### Striped Lines

Striped lines are a style of line.
It consists of alternating top-left-to-bottom-right white (TODO: base tile background) and colored stripes.
The angle of the stripes is 45 degrees from horizontal, and each stripe is `1p` wide.
The stripes are laid out from the map's origin, not along each line, so they keep their angle in [turns](#turns)
and carry on without a break from one line to the next.

Striped lines may be turned on in the inspectors for the service, or for the line segment.
When turned on in the service inspector, all line segments of that service become striped. Turning the option off turns all segments solid.
A segment may be given another style in its own inspector afterwards.

### Line limitations

Lines may only connect to bullets of the same symbol.
Drawing a line gives its bullets the symbol of its [service](#services), so any bullets may be joined.
Two bullets are joined by at most one line.

A line stops at every bullet of its symbol that it passes exactly through the center of:

- A line drawn through such bullets is divided into one line between each two consecutive bullets.
  Parts of the way that already have a line keep it.
- When a bullet is placed on a line, by adding, moving or rotating, the line is divided at the bullet,
  and both parts keep its color.
- When a bullet on a line is given the line's symbol in its inspector, the line is divided at the bullet
  once the bullet is no longer inspected, so that half-typed symbols do not divide lines.

A [turn](#turns) is divided only at bullets on its straight legs, not on its arc.
The part with the arc stays a turn, and the other parts are straight lines.
Where it is divided does not depend on the lines beside it: its arc is taken to have the minimum radius.

A line cannot be drawn where lines already join its two bullets all the way along,
so lines of the same symbol never exactly overlap.

### Straight line

The simplest line is a straight line, connecting point-to-point between two bullets.

While it is [drawn](#services), a straight line snaps to the nearest multiple of 45 degrees from its first bullet.
It ends at a bullet only if that bullet's center is exactly on the snapped line; other bullets need a [turn](#turns).
Moving or rotating bullets afterwards may still leave the line at any angle.

### Layers

Layers determine what lines are on top or on the bottom.
A layer is an integer, and lines on higher layers are on top. Lines on the same layer go by their order, the later one on top.
A new line is on layer 0, and layers may be negative, to put lines beneath the others.
When a line is divided, its parts stay on its layer.
The layer a line is on may be changed in the [inspect menu](#inspecting-lines).

## Tools

Tiles, bullets, and stations each have tools to manipulate them.

### Basic Flow

The app starts with the Inspect tool selected.
When another tool is selected by clicking its button in the sidebar, the app enters a state for that tool.
The user does actions while in this state, then clicking the button again, clicking a different tool's button,
right-clicking on the canvas, or pressing Escape will exit the state.
(While a tool's pop-up is open, Escape only closes the pop-up.)
The state returns to the Inspect tool, and the user can then use another tool.

### Exiting pop-ups

Pressing Enter or clicking "Add"/"OK"/etc will exit the pop-up and perform the action of the tool.
Presing Escape, clicking the tool button again, or clicking the cancel button, will discard and not perform the action of the tool.

### Manipulators

#### Inspect

Inspect is the default tool. When no tools are selected, the Inspect tool is selected.
The Inspect tool allows the user to view and edit properties of clickable elements.
All non-tile elements on the map are clickable (bullets, station labels, lines, and transfers).
When clicked, a dialog appears over the sidebar that shows various properties (_except_ for position) of the inspected element.
(If the sidebar is closed, the dialog forces the sidebar open. When the dialog is closed, it closes the sidebar with it.)
The dialog allows for changing the shown properties, shows changes to the element live.
The inspected element is outlined on the map with a dashed line, whichever kind of element it is.
Clicking another element inspects it instead; clicking empty map, the dialog's close button, Enter or Escape closes the dialog.

##### Inspecting Bullets

Inspecting a bullet allows the user to edit its symbol, color, and shape.
It includes a link to the station that owns the bullet.

##### Inspecting Stations

Inspecting a station allows the user to edit its label and its text anchor, and to [hide the label](#station-label) with an eye button.
While the label is hidden, the station's bullets are outlined instead of it.
It includes buttons to add more bullets, move the entire station, move only its label, rotate the station bullets, and move the anchor (for diagonal stations).
A list of bullets that the station owns is included, and one of its transfers, if it has any.
It also has a button for deleting the station. A pop-up asks the user to confirm, saying how much is deleted.
Deleting a station deletes its bullets, every line that starts or ends at one of them, and their part in transfers.

##### Inspecting Lines

Inspecting a line allows the user to edit its color and [style](#line-styling), and shows its [layer](#layers).
A group of buttons changes the layer, from left to right:

- Bottom: moves the line one layer below every other line.
- Down: moves it down 1 layer.
- Up: moves it up 1 layer.
- Top: moves it one layer above every other line.

A line that is alone on the top layer cannot be moved further up, nor one alone on the bottom layer further down;
those buttons are disabled.

If the line belongs to a [service](#services), its inspector includes a link that opens the service's dialog.

##### Selecting a group

Shift-clicking a bullet or a station label adds its whole station to a group selection,
matching Shift in the Move tool; an element already selected counts as its station.
Shift-clicking a station already in the group takes it out again, and shift-clicking empty map keeps the group.
A group of one station is that station's selection, and shows the station's dialog.
Every bullet and label of the group is outlined. The group's dialog links to each of its stations,
and starts the Move tool carrying the whole group and the Rotate tool turning it.

#### Move

The Move tool moves bullets, station labels, whole stations, and [big bullets](#big-bullets).

1. The user activates the tool.
2. The user clicks on an element to pick it up. It becomes a ghost preview that follows the cursor, snapped to the cell under it.
    - Clicking a bullet picks up that bullet.
    - Clicking a station label picks up that label.
    - Clicking a big bullet picks up that big bullet.
    - Shift-clicking a bullet or a label picks up the whole station: its bullets and its label.
    - The station inspector also has a Move Station button that picks up the whole station,
      by its anchor. Placing the station, or exiting the tool, then returns to the station's inspector.
      Its Move Label button picks up only the label in the same way.
      A group's inspector has a Move Group button that picks up every station of the group in the same way,
      by the group's top-left-most anchor.
      What is picked up keeps its offset from the cell it was grabbed by,
      except for a bullet of a station with others, which snaps to the station's slot nearest the cursor.
      Every element being moved is outlined, as the inspected element is.
3. While the ghost is out, the station's transfers are drawn as they would be with the ghost in place.
4. The user clicks on the map to place it:
    - A bullet may be placed in an empty slot where its station stays a line or L shape.
      Placed on another bullet of the same station, the two bullets swap positions.
      The anchor stays where it is, unless the bullet was on it and the new shape has no place for it there;
      then it goes with the bullet.
    - A station's only bullet may be placed anywhere empty, and takes the anchor along.
    - A label may be placed on any cell. Labels do not block cells, so it may overlap other elements.
    - A station, or a group of stations, may be placed where none of its bullets overlaps
      a bullet outside the station or group.
    - A big bullet may be placed where it overlaps no station's bullet and no other big bullet.
    - Anywhere else, the cursor shows that it cannot be placed, and the ghost stays where the element was.
      Placing an element where it already is changes nothing.
5. The element's position changes, and the tool stays active for the next move,
   unless it was started from an inspector.

Pressing Escape or right-clicking while an element is picked up puts it back where it was and exits the tool.

#### Move Anchor

The Move Anchor tool changes which slot a station is anchored by. It is started from the station's inspector,
which also marks the anchor on the map with brackets around its cell.

1. The user activates the tool. The marker follows the cursor along the station's slots, with or without a bullet in them.
   A station with one bullet may be anchored in any horizontal, vertical or 45-degree direction from it.
2. The user clicks to place the anchor, and the tool returns to the station's inspector.

The bullets keep their places relative to each other.
In a diagonal station the new anchor's slot may be off the grid, and the anchor must be on it,
so the whole station shifts, by less than a cell, to put the slot on the nearest cell.

#### Rotate

The Rotate tool turns a group of whole stations about a pivot cell, in steps of 45 degrees.

1. The user activates the tool, from the sidebar or from a station's or group's inspector.
    - Started from an inspector, the tool turns its station or group.
    - Started from the sidebar, the user picks the stations first: clicking a bullet or a label picks its station,
      and shift-clicking adds stations to the group or takes them out, as in the Inspect tool.
      Every station to turn is outlined.
2. With at least one station picked, the user clicks a cell to set the pivot. It may be any cell, and is marked with a crosshair.
3. The group's bullet farthest from the pivot is its hand. The group turns so that the hand points
   as near as it can to the cursor's direction from the pivot, in steps of 45 degrees.
   The turned group is drawn as a ghost preview, outlined, with the stations' transfers as they would be.
4. The user clicks to put the group down. If a bullet would overlap a bullet of a station outside the group,
   the cursor shows that it cannot be put down there.
5. The group's stations change, and the tool returns to the Inspect tool with the group selected.

Pressing Escape or right-clicking leaves the tool without turning anything, also returning to the group's inspector.

Each station turns as a whole, so it keeps its shape:

- Its anchor goes around the pivot on the square ring of cells at its distance from the pivot,
  sliding as many cells along the ring per step as that distance.
  An anchor on a horizontal, vertical or 45-degree line out from the pivot stays on such a line, the same number of cells away,
  so a straight run of single-bullet stations stays a run of neighbors.
- Its bullets turn about its anchor by exactly 45 degrees a step, staying in the same slots.
- Its label does not turn: it keeps its offset from the anchor, moving as far as the anchor does.

A [turn](#turns) between two stations of the group turns with them, at every angle.
At odd multiples of 45 degrees, its horizontal and vertical legs become diagonal ones, and the other way around.
So do the legs of a 45- or 135-degree turn.
A turn with only one end in the group goes on starting as it did.

#### Delete

The delete tool deletes elements from the map.

1. The user activates the tool.
2. The user clicks on an element to delete it:
    - Clicking a line or a transfer deletes it. Its bullets stay.
    - Clicking a [big bullet](#big-bullets) deletes it. Its service stays.
    - Clicking a bullet deletes it, and every line that starts or ends at it.
      The station's anchor stays where it is, unless the station's new shape has no place for it there;
      then it goes to one of the station's other bullets.
    - Clicking a station label gives the same confirmation pop-up as the station's inspector before deleting the station.
      So does clicking a station's only bullet, as a station cannot be without bullets.
3. The tool stays active for the next deletion.

A bullet cannot be deleted if the station's other bullets would not make a line or L shape without it,
such as the corner of a longer L, or if they would overlap another station's bullets.
The cursor and the directions show this when the bullet is hovered.

### Map Elements

#### Add Bullet

The Add Bullet tool adds bullets to the canvas.
It is only accessible from the station inspector menu, as bullets are not "free-floating" without a station, and it follows on from the Add Station tool for the new station.
A new station's first bullet may go on any empty cell, and the station joins the document with it, anchored to that cell.
The bullets it places are added to that station.
When active, a ghost bullet appears on the user's cursor, snapped to the station's nearest slot, and the station's anchor is marked.
The ghost only appears in empty slots where a bullet keeps the station a line or L shape that its anchor is on;
anywhere else the cursor shows that the bullet cannot be placed.
When the user left clicks, a blank bullet is placed in the slot,
and the station's thick transfers are drawn with it.
A pop-up appears allowing the user to enter the symbol, color, and shape of the bullet.
Pressing Enter or the Add button adds the bullet to the document, and it is rendered on the map.
Pressing Escape, clicking away from the pop-up, or pressing the Cancel button discards the bullet.
The tool stays active for adding more bullets to the station.
Exiting it, by the Done button in the sidebar or the usual ways, returns to the station's inspector.

#### Add Station

The Add Station tool adds a station to the document.

1. The user activates the tool. A ghost station label appears on the user's cursor.
1. The user left-clicks on the map. The label is placed there, and a pop-up for the station name appears.
1. Pressing Enter or the Next button starts the Add Bullet tool for the new station.
1. The first bullet placed adds the station to the document; the user goes on adding its other bullets.
1. Exiting the Add Bullet tool completes the station and opens the station's inspector.

The user may exit this flow at any time before the first bullet is added, and it will discard the station.

#### Add Transfer

The Add Transfer tool adds [thin](#thin-transfers) and [dotted](#dotted-transfers) transfers between stations.

1. The user activates the tool, with the button of the kind of transfer to add. The other button switches to the other kind.
2. The user clicks on a bullet to start a transfer there. A ghost of the transfer follows the cursor.
3. Optionally, the user clicks on an empty cell to run the trunk through it, such as to go around other bullets.
   The first leg goes horizontally or vertically, whichever way the cell is farther. Clicking another cell runs the trunk through that one instead.
4. The user clicks on a bullet of another station to end the transfer. The tool stays active for the next transfer.

Pressing F flips the transfer to turn the other way.
Without a cell to run through, a transfer is straight if its bullets are in the same row or column, and an L otherwise.
The L leaves the end of a station's row of bullets along the row, and other bullets of the row across it, so that it does not run over the station.

To add a branch, the user clicks on a transfer instead of either bullet: on the transfer and then the bullet to join to it, or the other way around.
The branch meets the trunk at a right angle, wherever on the transfer the user clicks.
A transfer that already joins the first bullet's station cannot be joined again, so clicking on it runs the trunk through that cell, as on an empty one.
The transfer's inspector also has an Add Branch button for this, which returns to the inspector once the branch is added.

A dotted transfer is added in the same way, except:

- By default it leaves its first bullet horizontally or vertically, the way a thin transfer would, but bends by at most 50 degrees.
  Where that would bend it by less than 20 degrees, such as between bullets in the same row or column, it bends by 50 degrees instead:
  below bullets that are side by side, and to the right of bullets that are above each other.
- Clicking an empty cell bends it to run through that cell, as nearly as whole degrees and a half circle allow.
- Pressing F bends it to the other side.
- Clicking on a transfer does not make a branch.

#### Add Blob

The Add Blob tool adds [blob transfers](#blob-transfers) around stations.

1. The user activates the tool.
2. The user clicks on a station, by one of its bullets or its label. It is outlined.
3. The user clicks on another station to join it to the first in a blob. The blob is shown while the cursor is on one of the station's bullets.
   Clicking on more stations joins them to the same blob.
4. Clicking on an empty cell lets go of the blob, so that the user can start another.

If either station is in a blob already, the other joins that blob. If both are in different blobs, the two become one.
The blob's inspector also has an Add Station button for this, which returns to the inspector once a station is added.

### Services

A service has a symbol, the color and style of its lines, and the shape of its bullets.
It is identified by an ID, not by its symbol, so different services may share a symbol, such as a local and an express.
Each line belongs to the service it was drawn for.

A service's bullets are those with its symbol that its lines join. Bullets with its symbol that its lines do not join
are also its own, unless another service has the same symbol, or the symbol is empty, as it is then unclear whose they are.

All services that exist in the document are listed in the sidebar.

The "+" bullet at the end of the list adds a new service to the document and opens it as if it was clicked.
A new service is black and has no name. Its symbol is the first of 1-9 and A-Z that no service or bullet has,
to be replaced by the user.

When a service is clicked, its properties are shown in the sidebar.
The user may edit properties of the service:

- Symbol. Other services may have the same one.
  It changes once the user leaves the field or the dialog, so that half-typed symbols do not change the map.
  The service's bullets take the new symbol.
- Full name
- Color. All of the service's lines take the new color.
- Line style: solid or [striped](#striped-lines). All of the service's lines take the new style.
- Bullet shape: circle (the default) or diamond. All of the service's bullets take the new shape, and so do its [big bullets](#big-bullets).
  A station's bullet may be given another shape in its inspector afterwards.

The user may draw the service's lines from its dialog. Nothing is drawn until the user starts line drawing mode,
by clicking the button in the dialog for the kind of line to draw: straight, a 90-degree [turn](#turns) with horizontal and vertical legs or with diagonal ones, or a 45- or 135-degree turn.

1. A toast shows directing the user to click on the starting bullet.
1. After the user clicks on a bullet, that bullet becomes the starting point. A new toast directs the user to select the second bullet,
   and a ghost of the line follows the cursor. While drawing a turn, pressing F flips it to start the other way,
   or for a 135-degree turn, goes on to the next of the ways it can take.
1. When the second bullet is clicked, the line is placed in the service's color and line style, and the user may draw another.

Pressing Escape, right-clicking on the canvas, or clicking the same button again exits line drawing mode, dropping any line in progress.
The dialog stays open. Clicking another kind's button switches to that kind.

Placing a line overwrites the symbols of its two bullets, and of every bullet its straight parts pass exactly through the center of,
with the service's symbol, whatever they were before. The line is divided at each of them.
Those that were not the service's bullets before also take its bullet shape.
Parts of the way whose bullets a line already joins keep that line, but it becomes the service's, with its color and line style, and the new shape.
Drawing over a line is therefore how to change it from straight to a turn, or back, or flip it.
Other lines at a bullet whose symbol was overwritten stay as they are.

The service's dialog has a button for deleting the service. A pop-up asks the user to confirm, saying how much is deleted.
Deleting a service deletes its lines, whatever their color or symbol, as services may share both.
The service's bullets stay, with their symbol made empty,
except those that lines of another service with the same symbol also join. Other lines at those bullets stay as they are.

Closing the service's dialog keeps all changes and returns to the Inspect tool.
While not drawing, Escape also closes it, as it does an inspector, and right-clicking does nothing.

#### Turns

Turns may be 45, 90 or 135 degrees.
They have a constant width throughout the turn.
Parallel turns have a constant distance between centers.
Turns have a start and end point like other segments in a line.

The minimum turn is a "radius" 1 curve (start and end points are diagonally adjacent on the grid).

A 90-degree turn starts horizontally, vertically or along either diagonal, and ends at a right angle to that.
It is a quarter circle with straight legs before and after it for the rest of the way.

A 45-degree turn has a diagonal leg and a straight one, joined by an eighth of a circle.
The diagonal leg goes all of the shorter way between the bullets, horizontally or vertically,
and the straight leg goes the rest of the longer way. Either leg may come first.

A 135-degree turn doubles back (e.g. the A between Broad Channel and Beach 67 St).
It has a diagonal leg and a straight one, joined by three eighths of a circle.
There are up to six between two bullets, so the way each leg runs is stored.
The legs keep to those ways when its bullets move, so it opens up to 45 degrees where they then meet at that angle.

They are as tight as they can be:

- A turn has radius 1, the minimum, or 1.75 if it is 135 degrees, as on the MTA map.
- A turn that goes around another of the same angle, one cell farther out on both legs, has a radius one larger than it.
  Lines that run side by side therefore turn around the same center, which keeps them the same distance apart.
- Where its bullets are too close to its corner for that radius, a turn has the largest radius that fits.

The radius is worked out from the lines on the map, not stored, so it changes as lines beside it are added or removed.
A turn whose bullets are in the same row or column is drawn straight, until they move apart again,
unless both of its legs are diagonal. A turn with a diagonal leg is drawn straight when its bullets are on the same diagonal.
A 135-degree turn is drawn straight only when its bullets are in line with one of its legs.

A new 90-degree turn starts at a right angle to the row of bullets it leaves, going by the arm its bullet is on in an L-shaped station.
Where there is no such row (a single bullet on its anchor, the corner of an L, or a diagonal station),
it starts so that it ends at a right angle to the row it arrives at, or else horizontally.

A new 90-degree turn with diagonal legs does the same in diagonal stations.
Where neither station is diagonal, it starts along the diagonal that goes down to the right.

A new 45-degree turn follows the same idea: it leaves a diagonal station by its diagonal leg,
and a horizontal or vertical row by its straight leg, unless that would run along the row.
Where there is no row to leave, it goes by the row it arrives at, or else starts with the straight leg.

A new 135-degree turn leaves the row it starts at as close to a right angle as it can, then arrives as close to one as it can,
and otherwise takes the shortest way.

The user can flip any of them while drawing.

#### Big Bullets

The service menu allows for adding "big bullets" to the map.
On the MTA map, this is placed around the terminals for services.
The big bullet is `2.125u` in diameter, and has the same color as the service.
It also has the service's symbol and bullet shape, so all of them follow the service when it is edited.

A service stores the cells its big bullets are centered on. They belong to no station, and are deleted with the service.
They are drawn above lines and beneath stations.

1. The user clicks the Add Big Bullet button in the service's dialog, which shows the service's bullet in its label.
2. A ghost of the big bullet follows the cursor, snapped to the cell under it.
   Where it would overlap a station's bullet or another big bullet, there is no ghost,
   and the cursor shows that it cannot be placed.
3. The user clicks to place it, and the tool returns to the service's dialog.

Pressing Escape or right-clicking leaves the tool without placing anything, also returning to the service's dialog.

A big bullet can be moved afterwards with the [Move tool](#move), and deleted with the [Delete tool](#delete).

The overlap is only checked when placing or moving a big bullet: bullets may still be added, moved or rotated onto it.

