# SadMachinesP86.github.io
A small collection of standalone web tools, served by GitHub Pages. There is no build step.

- `/` - landing page linking to each tool.
- `/bible/` - Bible Verse Helper. Searches for scriptures from bible-api.com using simple text input, and pulls up several scriptures side-by-side.
- `/popdarts/` - Pop Darts score tracker. Players are identified by dart color. The current game is saved in the browser, so it survives a refresh.

## Pop Darts scoring
- A dart on the Target Marker is 10 points, the closest dart is 3, and every other dart that sticks is 1.
- Each dart scores once. A dart on the marker is the closest dart, so the 3 points are not awarded in a round where any dart is on the marker.
- Cancellation scoring: only the round's top scorer gains points, equal to their round total minus the next best total. A tied round scores nothing.
- The first player to reach 21 or more wins.
