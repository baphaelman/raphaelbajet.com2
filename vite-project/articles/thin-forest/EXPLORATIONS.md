# The Thin Forest: explorations

Outlines for the mini-explorations the Next screens link to (proposed by an agent, 2026-12-02; for the user to cut, change or keep). Every Next screen answers a small question, asks bigger ones, and links to one of these, which answers them step by step and asks the next ones. Format and code: `CLAUDE.md`, **Next screens and explorations**. Each is `thin-forest.html?x=<name>`: its screens carry `data-x="<name>"`, and its name goes in `XS` once it's built.

## Near Misses (`near-misses`): built

From **Closer and Closer**. How fast do the near misses close in? How far is it between records? Which number is hardest to approximate?

1. **The tour** (the bullet-time tour and the approximations, moved from Back through the plane).
2. **How fast:** each near miss solves b² − 2a² = ±1, so it sits on a hyperbola hugging the line. b − a√2 = ±1/(b + a√2), so miss × a → 1/(2√2) ≈ 0.354. Visual: the hyperbolas, and a table of miss and miss × a.
3. **How far between records:** (a, b) → (a + b, 2a + b) takes each to the next, × (1 + √2) ≈ 2.414. Squared, it's a squeeze that keeps the grid. Visual: the grid flows along the hyperbolas and lands on itself, (29, 41) onto (5, 7).
4. **Slowest:** φ, with Fibonacci near misses; miss × a → 1/√5, the worst possible (Hurwitz, 1891). Visual: the φ line, its hyperbolas b² − ab − a² = ±1, and its table.
5. **Further:**
   - Liouville numbers: misses faster than any power; transcendental.
   - Continued fractions: [1; 2, 2, …] against [1; 1, 1, …], and why 1s are slow.
   - Random directions do better infinitely often (Khinchin, 1924).
   - *Possible next steps:*
     - a continued-fraction screen: the Euclidean algorithm on the line itself, the "nose" of the near misses as a convex hull, Klein's polygons;
     - the Markov spectrum: the next-worst numbers after φ, √2…

## Almost Every Direction (`every-direction`): to come

From **(Almost) Every direction**. Blocked directions are everywhere: how can something everywhere take no room? Aimed at random, how close does the line pass to a tree within a given distance?

1. **Countable:** list the rational slopes, Calkin–Wilf or by height. Visual: a spiral walking every direction (a, b) in order, each one lighting its tree.
2. **No room:** a wedge of angle ε/2ⁿ on the n-th; the sum is ε. Visual: the wedges (as on the screen) and a running total under them that shrinks with ε. Answer: measure zero.
3. **Everywhere, yet no room:**
   - Between any two clear directions is a blocked one, and the other way round. Visual: zoom into an arc of directions; at every scale, specks of blocked directions.
   - Contrast "everywhere" (dense) with "big" (measure). Cantor's set is the other way round: no room and uncountable.
4. **Random aim, how close:**
   - Every line passes within about 1/L of some tree no further than L (Dirichlet: some q ≤ L has qα within 1/L of a whole number), and for a random line that's about all.
   - Visual: pick random directions, plot closest-miss × distance as L grows: it hovers, with occasional deep dips (Khinchin), against √2's flat 0.354.
5. **Further:** Baire category (the irrationals are "big" in a second sense too); the Gauss measure of continued-fraction digits; what "random direction" means on a sphere (3D forest).

## Off the Grid (`off-grid`): to come (its screen, Step off the grid, was dropped from the article on 2026-12-02)

From **Step off the grid**. From (√2, √3), which directions are blocked? Wherever you stand, is almost every direction still clear?

1. **From (½, 0):** a line along (a, b) meets a tree only at (½ + a/2, b/2): a odd, b even. Visual: color every direction by blocked or clear; a checkered pattern of slopes.
2. **From (√2, √3):**
   - Direction (a, b) would need √2 + ta and √3 + tb both whole; since 1, √2 and √3 are independent over the rationals, that never happens.
   - Every rational direction is clear, and only the countably many directions straight at a tree, irrational ones, are blocked.
   - Visual: the same spiral of directions, now all clear; then the lines toward trees, each irrational.
3. **Wherever you stand:**
   - There are countably many trees, so countably many blocked directions: measure zero, always.
   - Answer: yes, almost every direction is clear, from anywhere.
4. **What a spot sees:** of the trees within L, the origin sees 6/π² (the coprime pairs: the rest hide behind nearer ones); from (½, 0), a different fraction; from (√2, √3) no tree hides another, so it sees them all.
5. **Further:**
   - Moving viewpoint: walk from (0, 0) to (1, 0) and watch the blocked set change.
   - Visible-lattice-point density (6/π²) as its own question: why π?

## Other Forests (`other-forests`): to come

From **Other forests**. Which patterns of thin trees, symmetric or not, block every direction? How far can you expect to see in randomly seeded forests? (The user's questions.)

1. **Any lattice:**
   - A linear map takes the square grid to any lattice, and lines through you to lines through you. So every lattice forest has clear lines: the images of irrational ones.
   - Visual: the shear (as on the screen), then a general linear map, morphing.
2. **Not a lattice:** finitely many tree heights, a quasicrystal (Penrose's vertices).
   - Clear lines still exist: the trees are countable, so the blocked directions are countable.
   - So any countable forest of thin trees has a clear line, almost every line in fact.
   - Answer to "which patterns block every direction": none, with thin trees.
3. **To block every direction you need width,** or uncountably many trees: a dense forest (trees at every rational point) blocks every rational direction at once but still not the irrational ones. Visual: zoom into a rational-point forest.
4. **Random forests:**
   - Trees with width r at random places (a Poisson process of density λ): the distance you see is exponential, with mean 1/(2rλ) (the gaze sweeps a strip 2r wide).
   - Visual: sample forests and their gaze lengths, the histogram, against the lattice's 1/r (Pólya).
5. **Further:** thin trees but a finite forest (an orchard); Pólya's orchard problem; hyperuniform forests (between lattice and random).

## The Thick Forest (`thick-forest`): built, as its own article

From **Thick Trees** (`thick-forest.html`; see `../thick-forest/CLAUDE.md`). Pólya's question by Minkowski's theorem.

## Footnotes (`footnotes`): to come

From **Footnote: Why do Clicks Hit?** Which tree does a click meet, on average, and how far off? Could any screen, or any computer, aim between the trees?

1. **The click's tree:**
   - A click q pixels to a unit at (a, b) pixels aims along (a/g, b/g), g = gcd(a, b); its tree is that far.
   - Visual: a heat map of the stage, each pixel colored by how far its tree is.
   - Answer: most pixels are coprime pairs (6/π² of them), so the tree is usually the pixel itself, scaled: far, and farther as you zoom in.
2. **Floats:**
   - Every double is a fraction with a power-of-2 denominator. Math.SQRT2 = 6369051672525773/2⁵², so this page's √2 line meets tree (2⁵², 6369051672525773), about 7.8 quadrillion units off.
   - Visual: zoom out, out, out (R_MAX 1e12 isn't enough: say how much further).
3. **Could anything aim between them:**
   - No finite description picks out an irrational direction as a decimal, but a formula can (√2 itself). Symbolic math aims exactly; any physical aim is a range of directions, which always contains rational ones.
   - Answer: a computer can know the line is clear without drawing it.
4. **Further:** interval arithmetic (a range of aims, all blocked or not); computable numbers; how a line-drawing algorithm (Bresenham) is itself a sequence of near misses.
