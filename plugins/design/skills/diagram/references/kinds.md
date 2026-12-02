# Kinds of diagram

Pick the kind from what the claim is about. If two kinds fit, the one with fewer shapes wins.

| The claim is about | Kind | Must show | Leave out |
|---|---|---|---|
| Steps and decisions in order | Flow | Start, end, each decision as a question with its labeled exits (`yes`, `no`, `timeout`) | Steps no branch depends on |
| Which parts exist and how they talk | Architecture | The boundary that matters (browser and server, own and third party, sync and async), each part's job in a word or three, labeled connections | Every service the system has; vendor logos |
| Who calls whom, in which order | Sequence | One lifeline per actor, left to right in order of first appearance; numbered or ordered messages with their payload; the reply that matters | Replies nobody reads; internal calls of one actor |
| The states something can be in | State | Every state, the start and end states, each transition labeled with the event (and guard) that causes it | States the claim does not touch |
| Events over time | Timeline | One time axis, evenly scaled or marked as not to scale, the events the claim needs, durations as bars where they overlap | Decoration between events |
| What changes between options, or before and after | Comparison | Both versions in the same layout and order, the differing box or edge in the accent and labeled with what it changes | A box per option with nothing connecting it to the system |
| A data model | Entity relation | The entities the claim is about, their key fields, relations with cardinality | Every column |

## Size

- A one-hop question is three shapes; a change that reroutes data needs every part on the new
  route and the arrow that shows the order.
- About nine shapes is the most a reader takes in at once. Beyond that, split into an overview
  and a detail figure, or group parts in labeled boundaries.
- Read direction follows the content: flows and sequences left to right or top to bottom, layers
  top to bottom with the user on top, time left to right.

## Layered systems (architecture)

Draw the level the reader needs and say which it is: the system in its surroundings (people and
other systems), its running parts (apps, databases, queues), or the pieces inside one part. Each
box names the thing and its job ("Orders API, takes and validates orders"); each arrow names the
intent and, where it matters, the protocol (`publishes OrderPlaced, AMQP`). A title says the level
and scope; a key explains any shape or line style that carries meaning.
