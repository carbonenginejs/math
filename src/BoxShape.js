// BoxShape: Destiny's oriented box (destiny/src/BoxShape.h, BoxShape.cpp), in double as Destiny's `Vector3d` works.
// Storage is one Float64Array(51) holding the members Carbon precomputes in the constructor:
//   [ 0..23]  m_corners, the eight corners in BoxCorner order, three doubles each;
//   [24..41]  the six sides' m_normal, in BoxSide order, three doubles each;
//   [42..50]  m_localX, m_localY and m_localZ, the three full-length edges from corner A.
// A side's four vertices, which Carbon copies into each RectangleShape (m_a to m_d), are read from the corners
// through SIDE_CORNERS.
// The sweeps keep Carbon's outputs: the collision point, the collision time and the normal are separate
// caller-owned arrays (the time is element 0 of its array), and a miss leaves whatever Carbon had written by then.

import { collideSphereRectangle } from "./geometry.js";

/**
 * Destiny BoxShape
 * @typedef {Float64Array} boxShape
 */
export class BoxShape
{
    /**
     * Carbon: BoxCorner (destiny/src/BoxShape.h:7-18)
     * @enum {number}
     */
    static BoxCorner = {
        CORNER_A: 0,
        CORNER_B: 1,
        CORNER_C: 2,
        CORNER_D: 3,
        CORNER_E: 4,
        CORNER_F: 5,
        CORNER_G: 6,
        CORNER_H: 7,
        CORNER_COUNT: 8
    };

    /**
     * Carbon: BoxSide (destiny/src/BoxShape.h:20-29)
     * @enum {number}
     */
    static BoxSide = {
        SIDE_FRONT: 0,
        SIDE_BACK: 1,
        SIDE_LEFT: 2,
        SIDE_RIGHT: 3,
        SIDE_TOP: 4,
        SIDE_BOTTOM: 5,
        SIDE_COUNT: 6
    };

    /**
     * Carbon: BoxShape::BoxShape() (destiny/src/BoxShape.h:48)
     * Creates a box with every member zero.
     * @returns {boxShape}
     */
    static create()
    {
        return new Float64Array(51);
    } // BoxShape.h:48

    /**
     * Carbon: BoxShape::BoxShape (destiny/src/BoxShape.cpp:34-56)
     * Builds a box from one corner and the three full-length edges that leave it: the eight corners, each side's
     * unit normal ((b - a) x (c - a) of its first three vertices, as `RectangleShape`'s constructor has it,
     * BoxShape.cpp:8-18) and the three edges. The edges are taken as given; nothing makes them perpendicular.
     * @param {boxShape} out
     * @param {ArrayLike<number>} corner Corner A.
     * @param {ArrayLike<number>} localX The edge from A to B.
     * @param {ArrayLike<number>} localY The edge from A to C.
     * @param {ArrayLike<number>} localZ The edge from A to D.
     * @returns {boxShape} out
     */
    static fromCornerAxes(out, corner, localX, localY, localZ)
    {
        for (let i = 0; i < 3; ++i)
        {
            const a = corner[i], x = localX[i], y = localY[i], z = localZ[i];
            const b = a + x, c = a + y, e = b + y;
            out[i] = a;
            out[3 + i] = b;
            out[6 + i] = c;
            out[9 + i] = a + z;
            out[12 + i] = e;
            out[15 + i] = c + z;
            out[18 + i] = b + z;
            out[21 + i] = e + z;
            out[AXES + i] = x;
            out[AXES + 3 + i] = y;
            out[AXES + 6 + i] = z;
        }

        for (let side = 0; side < 6; ++side)
        {
            const
                a = SIDE_CORNERS[side * 4] * 3,
                b = SIDE_CORNERS[side * 4 + 1] * 3,
                c = SIDE_CORNERS[side * 4 + 2] * 3,
                n = NORMALS + side * 3;

            const
                abx = out[b] - out[a], aby = out[b + 1] - out[a + 1], abz = out[b + 2] - out[a + 2],
                acx = out[c] - out[a], acy = out[c + 1] - out[a + 1], acz = out[c + 2] - out[a + 2];

            const
                x = aby * acz - abz * acy,
                y = abz * acx - abx * acz,
                z = abx * acy - aby * acx;

            let norm = Math.sqrt(x * x + y * y + z * z);
            if (norm !== 0.0)
            {
                norm = 1.0 / norm;
                out[n] = x * norm;
                out[n + 1] = y * norm;
                out[n + 2] = z * norm;
            }
            else
            {
                out[n] = x;
                out[n + 1] = y;
                out[n + 2] = z;
            }
        }
        return out;
    } // BoxShape.cpp:34

    /**
     * Ours: reads one corner of a box, where Carbon reads the public member `m_corners[corner]`.
     * @meta.cjs
     * @param {ArrayLike<number>} out Receives the corner.
     * @param {boxShape} box
     * @param {number} corner A BoxCorner.
     * @returns {ArrayLike<number>} out
     */
    static getCorner(out, box, corner)
    {
        const at = corner * 3;
        out[0] = box[at];
        out[1] = box[at + 1];
        out[2] = box[at + 2];
        return out;
    }

    /**
     * Ours: reads the unit normal of one side of a box, where Carbon reads the public member `m_sides[side].m_normal`.
     * @meta.cjs
     * @param {ArrayLike<number>} out Receives the normal.
     * @param {boxShape} box
     * @param {number} side A BoxSide.
     * @returns {ArrayLike<number>} out
     */
    static getSideNormal(out, box, side)
    {
        const at = NORMALS + side * 3;
        out[0] = box[at];
        out[1] = box[at + 1];
        out[2] = box[at + 2];
        return out;
    }

    /**
     * Ours: reads one edge of a box, where Carbon reads the public members `m_localX`, `m_localY` and `m_localZ`.
     * @meta.cjs
     * @param {ArrayLike<number>} out Receives the edge, at its full length.
     * @param {boxShape} box
     * @param {number} axis 0 for m_localX, 1 for m_localY, 2 for m_localZ.
     * @returns {ArrayLike<number>} out
     */
    static getAxis(out, box, axis)
    {
        const at = AXES + axis * 3;
        out[0] = box[at];
        out[1] = box[at + 1];
        out[2] = box[at + 2];
        return out;
    }

    /**
     * Carbon: BoxShape::GetClosestCornerToPoint (destiny/src/BoxShape.cpp:58-74)
     * The corner nearest a point. Of corners equally near, the first in BoxCorner order wins.
     * @param {boxShape} box
     * @param {ArrayLike<number>} p The point.
     * @returns {number} A BoxCorner.
     */
    static closestCorner(box, p)
    {
        const px = p[0], py = p[1], pz = p[2];
        let closestCorner = 0;
        let dx = box[0] - px, dy = box[1] - py, dz = box[2] - pz;
        let minDistSq = dx * dx + dy * dy + dz * dz;
        for (let i = 1; i < 8; ++i)
        {
            dx = box[i * 3] - px;
            dy = box[i * 3 + 1] - py;
            dz = box[i * 3 + 2] - pz;
            const distSq = dx * dx + dy * dy + dz * dz;
            if (distSq < minDistSq)
            {
                minDistSq = distSq;
                closestCorner = i;
            }
        }
        return closestCorner;
    } // BoxShape.cpp:58

    /**
     * Carbon: BoxShape::GetClosestPointOnBox (destiny/src/BoxShape.cpp:77-126)
     * The point of the box closest to a point: the offset from the centre, clamped along each edge's direction to
     * half the edge's length. A point inside the box is its own closest point, to rounding. An edge with no length
     * clamps to the centre along it.
     * @param {ArrayLike<number>} out Receives the closest point; may be p.
     * @param {boxShape} box
     * @param {ArrayLike<number>} p The point.
     * @returns {ArrayLike<number>} out
     */
    static closestPoint(out, box, p)
    {
        // q = GetCenter(); d = p - q
        let
            qx = box[0] + (box[21] - box[0]) * 0.5,
            qy = box[1] + (box[22] - box[1]) * 0.5,
            qz = box[2] + (box[23] - box[2]) * 0.5;
        const dx = p[0] - qx, dy = p[1] - qy, dz = p[2] - qz;

        for (let i = AXES; i < AXES + 9; i += 3)
        {
            let x = box[i], y = box[i + 1], z = box[i + 2];
            const length = Math.sqrt(x * x + y * y + z * z);
            const halfLength = length / 2.0;
            if (length !== 0.0)
            {
                const norm = 1.0 / length;
                x *= norm;
                y *= norm;
                z *= norm;
            }

            let dist = dx * x + dy * y + dz * z;
            if (dist > halfLength)
            {
                dist = halfLength;
            }
            else if (dist < -halfLength)
            {
                dist = -halfLength;
            }
            qx += dist * x;
            qy += dist * y;
            qz += dist * z;
        }

        out[0] = qx;
        out[1] = qy;
        out[2] = qz;
        return out;
    } // BoxShape.cpp:77

    /**
     * Carbon: BoxShape::RayIntersect (destiny/src/BoxShape.cpp:128-187)
     * An infinite line against the box, by the three slabs between its pairs of sides. The line is an origin and a
     * direction, as Carbon's body has it (its header calls them p0 and p1). The distances are in units of the
     * direction's length and either may be negative: the line is not cut off at the origin. A line that only
     * touches the box, entry and exit at one distance, misses.
     * Adapted: Carbon's `BoxSide& side1, double& d1, BoxSide& side2, double& d2` are one caller-owned array, since
     * JS has no references and the return value is already the hit flag.
     * Fix (BoxShape.cpp:166-170; Carbon known defect CE-504): Carbon gives a slab the line runs parallel to an
     * unbounded interval even when the origin lies outside that slab, so a line passing beside the box hits it. We
     * return false there and write nothing.
     * Fix (BoxShape.cpp:183; Carbon known defect CE-504): Carbon takes the exit side from the entry axis, though
     * the exit distance comes from the exit axis, so the exit side is wrong whenever the line leaves through
     * another pair of sides than it entered. We take the exit side from the exit axis.
     * @see Kay and Kajiya 1986, Ray Tracing Complex Scenes (REFERENCES.md)
     * @param {Float64Array|number[]} out Receives [ side1, d1, side2, d2 ]: the entry side and distance and the
     *   exit side and distance. A hit writes all four. A miss with no parallel slab outside writes d1 and d2 and
     *   leaves the sides, as Carbon does.
     * @param {boxShape} box
     * @param {ArrayLike<number>} origin A point on the line.
     * @param {ArrayLike<number>} ray The line's direction.
     * @returns {boolean} True when the line passes through the box.
     */
    static intersectLine(out, box, origin, ray)
    {
        // Transform origin to box center
        const
            ox = origin[0] - (box[0] + (box[21] - box[0]) * 0.5),
            oy = origin[1] - (box[1] + (box[22] - box[1]) * 0.5),
            oz = origin[2] - (box[2] + (box[23] - box[2]) * 0.5),
            rx = ray[0], ry = ray[1], rz = ray[2];

        let d1 = 0.0, d2 = 0.0, indexMin = 0, indexMax = 0, revertMin = 0, revertMax = 0;
        for (let i = 0; i < 3; ++i)
        {
            const
                x = box[AXES + i * 3], y = box[AXES + i * 3 + 1], z = box[AXES + i * 3 + 2],
                armLengthSq = x * x + y * y + z * z,
                armOrigin = x * ox + y * oy + z * oz,
                armRay = x * rx + y * ry + z * rz;

            let tmin, tmax, revert = 0;
            if (armRay < 0)
            {
                revert = 1;
                tmin = (0.5 * armLengthSq - armOrigin) / armRay;
                tmax = (-0.5 * armLengthSq - armOrigin) / armRay;
            }
            else if (armRay > 0)
            {
                tmin = (-0.5 * armLengthSq - armOrigin) / armRay;
                tmax = (0.5 * armLengthSq - armOrigin) / armRay;
            }
            else
            {
                // Fix (BoxShape.cpp:166-170; Carbon known defect CE-504): a line parallel to this slab and
                // outside it misses the box.
                if (armOrigin < -0.5 * armLengthSq || armOrigin > 0.5 * armLengthSq)
                {
                    return false;
                }
                tmin = -DBL_MAX;
                tmax = DBL_MAX;
            }

            // std::max_element and std::min_element: the first of equal elements wins
            if (i === 0 || d1 < tmin)
            {
                d1 = tmin;
                indexMin = i;
                revertMin = revert;
            }
            if (i === 0 || tmax < d2)
            {
                d2 = tmax;
                indexMax = i;
                revertMax = revert;
            }
        }

        out[1] = d1;
        out[3] = d2;

        if (d1 < d2)
        {
            out[0] = SIDE_MAPPING[indexMin * 2 + revertMin];
            // Fix (BoxShape.cpp:183; Carbon known defect CE-504): the exit side comes from the exit axis.
            out[2] = SIDE_MAPPING[indexMax * 2 + 1 - revertMax];
            return true;
        }
        return false;
    } // BoxShape.cpp:128

    /**
     * Carbon: BoxShape::CollideWithSphere (destiny/src/BoxShape.cpp:200-295)
     * A moving sphere against the box.
     * When the sphere already overlaps the box the result is true at time 0, and `normal` receives an extrication
     * vector, not a unit normal: the direction to push the sphere out and how far. For a centre outside the box
     * that is away from the closest point of the box, by the depth of the overlap. For a centre inside the box it
     * is out through the side the velocity's line reaches soonest, or through the nearest of the three sides at
     * the closest corner when the sphere is not moving, and never shorter than 1e-5. `collisionPoint` is not
     * written.
     * Otherwise the three sides at the corner nearest the sphere are tried in turn with `collideSphereRectangle`,
     * and the first hit is returned: the point of the box, the time as a fraction of the velocity, and the unit
     * normal.
     * A miss keeps Carbon's writes: `normal` holds the centre's offset from the closest point of the box when the
     * sphere was beyond all three sides but not touching, and the sides tried leave what `collideSphereRectangle`
     * wrote.
     * The inputs are read as Carbon's by-value arguments are: an output may be spherePosition or sphereVelocity.
     * @param {ArrayLike<number>} collisionPoint Receives the point of the box that is hit; untouched on overlap.
     * @param {ArrayLike<number>} collisionTime Receives the time at element 0.
     * @param {ArrayLike<number>} normal Receives the unit normal of the contact, or the extrication vector.
     * @param {boxShape} box
     * @param {ArrayLike<number>} spherePosition The sphere's centre at the start.
     * @param {number} sphereRadius The sphere's radius.
     * @param {ArrayLike<number>} sphereVelocity The sphere's displacement over the tested interval.
     * @returns {boolean} True on an overlap or a hit.
     */
    static collideWithSphere(collisionPoint, collisionTime, normal, box, spherePosition, sphereRadius,
        sphereVelocity)
    {
        SPHERE_RADIUS[0] = sphereRadius;
        return collideWithSphereInto(collisionPoint, collisionTime, normal, box, spherePosition, sphereVelocity);
    } // BoxShape.cpp:200

    /**
     * Carbon: BoxShape::GetCenter (destiny/src/BoxShape.cpp:297-301)
     * The centre of the box: corner A plus half the diagonal to corner H.
     * @param {ArrayLike<number>} out Receives the centre.
     * @param {boxShape} box
     * @returns {ArrayLike<number>} out
     */
    static getCenter(out, box)
    {
        out[0] = box[0] + (box[21] - box[0]) * 0.5;
        out[1] = box[1] + (box[22] - box[1]) * 0.5;
        out[2] = box[2] + (box[23] - box[2]) * 0.5;
        return out;
    } // BoxShape.cpp:297

    /**
     * Carbon: BoxShape::GetBoundingRadius (destiny/src/BoxShape.cpp:303-306)
     * The radius of the sphere about the centre that holds the box: half the diagonal from corner A to corner H.
     * @param {boxShape} box
     * @returns {number} The radius.
     */
    static radius(box)
    {
        const x = box[21] - box[0], y = box[22] - box[1], z = box[23] - box[2];
        return Math.sqrt(x * x + y * y + z * z) / 2.0;
    } // BoxShape.cpp:303
}

/**
 * Carbon: BoxShape::CollideWithSphere (destiny/src/BoxShape.cpp:200-295)
 * `BoxShape.collideWithSphere`'s arithmetic, for the radius in `SPHERE_RADIUS`. The radius is read from the module
 * slot and not passed, so that no caller has to put it on the heap to hand it over.
 * @param {ArrayLike<number>} collisionPoint Receives the point of the box that is hit; untouched on overlap.
 * @param {ArrayLike<number>} collisionTime Receives the time at element 0.
 * @param {ArrayLike<number>} normal Receives the unit normal of the contact, or the extrication vector.
 * @param {boxShape} box
 * @param {ArrayLike<number>} spherePosition The sphere's centre at the start.
 * @param {ArrayLike<number>} sphereVelocity The sphere's displacement over the tested interval.
 * @returns {boolean} True on an overlap or a hit.
 */
function collideWithSphereInto(collisionPoint, collisionTime, normal, box, spherePosition, sphereVelocity)
{
    const sphereRadius = SPHERE_RADIUS[0];
    const px = spherePosition[0], py = spherePosition[1], pz = spherePosition[2];
    POSITION[0] = px;
    POSITION[1] = py;
    POSITION[2] = pz;
    VELOCITY[0] = sphereVelocity[0];
    VELOCITY[1] = sphereVelocity[1];
    VELOCITY[2] = sphereVelocity[2];

    const connected = BoxShape.closestCorner(box, POSITION) * 3;
    let couldAlreadyBeInCollision = true;
    let shortestDistance = -1.0;
    let closestHalfspace = 0;

    for (let i = 0; i < 3; ++i)
    {
        const collisionSide = CONNECTED_SIDES[connected + i];

        // Check which sides of the plane we are on to see if we might already be inside the box
        // Note that even if we intersect all three planes we might still be at a corner and still not be in
        // collision.
        const
            n = NORMALS + collisionSide * 3,
            a = SIDE_CORNERS[collisionSide * 4] * 3,
            nx = box[n], ny = box[n + 1], nz = box[n + 2];

        // fromSphere = m_a - GetPointOnBallThatFirstIntersectsPlane( spherePosition, sphereRadius, m_normal )
        const halfspaceDistance =
            nx * (box[a] - (px - nx * sphereRadius)) +
            ny * (box[a + 1] - (py - ny * sphereRadius)) +
            nz * (box[a + 2] - (pz - nz * sphereRadius));

        if (halfspaceDistance >= 0.0)
        {
            if (halfspaceDistance < shortestDistance || shortestDistance === -1.0)
            {
                shortestDistance = halfspaceDistance;
                closestHalfspace = collisionSide;
            }
        }
        else
        {
            couldAlreadyBeInCollision = false;
            break;
        }
    }

    if (couldAlreadyBeInCollision)
    {
        BoxShape.closestPoint(CLOSEST, box, POSITION);
        let
            x = px - CLOSEST[0],
            y = py - CLOSEST[1],
            z = pz - CLOSEST[2];
        const normalLen = Math.sqrt(x * x + y * y + z * z);
        if (normalLen < sphereRadius)
        {
            // Some part of the sphere is inside the box
            if (normalLen < 1e-10)
            {
                // Our center is inside the box, we want it to go out the same way it entered, if possible
                const sphereSpeed = Math.sqrt(VELOCITY[0] * VELOCITY[0] + VELOCITY[1] * VELOCITY[1] +
                    VELOCITY[2] * VELOCITY[2]);
                let side = closestHalfspace, distance;
                if (sphereSpeed < 1e-10)
                {
                    // No direction, just pick the closest side.
                    distance = shortestDistance < 1e-5 ? 1e-5 : shortestDistance;
                }
                // Find the closest side along the ray
                else if (BoxShape.intersectLine(LINE, box, POSITION, VELOCITY))
                {
                    const d1 = Math.abs(LINE[1]), d2 = Math.abs(LINE[3]);
                    if (d1 < d2)
                    {
                        side = LINE[0];
                        distance = d1 * sphereSpeed;
                    }
                    else
                    {
                        side = LINE[2];
                        distance = d2 * sphereSpeed;
                    }
                    if (distance < 1e-5)
                    {
                        distance = 1e-5;
                    }
                }
                else
                {
                    // THIS SHOULD NOT HAPPEN, BUT RETURN THE CLOSEST SIDE HERE ANYWAY
                    distance = shortestDistance;
                }
                const n = NORMALS + side * 3;
                x = box[n] * distance;
                y = box[n + 1] * distance;
                z = box[n + 2] * distance;
            }
            else
            {
                // Our center must be outside the box
                const
                    extricationDistance = Math.abs(sphereRadius - normalLen),
                    norm = 1.0 / normalLen;
                x = x * norm * extricationDistance;
                y = y * norm * extricationDistance;
                z = z * norm * extricationDistance;
            }
            normal[0] = x;
            normal[1] = y;
            normal[2] = z;
            collisionTime[0] = 0.0;
            return true;
        }
        normal[0] = x;
        normal[1] = y;
        normal[2] = z;
    }

    // Check for collision with the sides.
    for (let i = 0; i < 3; ++i)
    {
        const corners = CONNECTED_SIDES[connected + i] * 4;
        const
            a = SIDE_CORNERS[corners] * 3,
            b = SIDE_CORNERS[corners + 1] * 3,
            c = SIDE_CORNERS[corners + 2] * 3,
            d = SIDE_CORNERS[corners + 3] * 3;
        SIDE_A[0] = box[a];
        SIDE_A[1] = box[a + 1];
        SIDE_A[2] = box[a + 2];
        SIDE_B[0] = box[b];
        SIDE_B[1] = box[b + 1];
        SIDE_B[2] = box[b + 2];
        SIDE_C[0] = box[c];
        SIDE_C[1] = box[c + 1];
        SIDE_C[2] = box[c + 2];
        SIDE_D[0] = box[d];
        SIDE_D[1] = box[d + 1];
        SIDE_D[2] = box[d + 2];
        if (collideSphereRectangle(collisionPoint, collisionTime, normal, POSITION, sphereRadius, VELOCITY,
            SIDE_A, SIDE_B, SIDE_C, SIDE_D))
        {
            return true;
        }
    }
    return false;
} // BoxShape.cpp:200

/** Where the six side normals start in a box. */
const NORMALS = 24;

/** Where the three edges start in a box. */
const AXES = 42;

/** std::numeric_limits<double>::max(); its negative is std::numeric_limits<double>::lowest(). */
const DBL_MAX = Number.MAX_VALUE;

/**
 * The corners each side's RectangleShape is built from, m_a to m_d, four per BoxSide
 * (destiny/src/BoxShape.cpp:46-51).
 */
const SIDE_CORNERS = new Uint8Array([
    7, 5, 3, 6, // SIDE_FRONT: H, F, D, G
    2, 4, 1, 0, // SIDE_BACK: C, E, B, A
    5, 2, 0, 3, // SIDE_LEFT: F, C, A, D
    4, 7, 6, 1, // SIDE_RIGHT: E, H, G, B
    2, 5, 7, 4, // SIDE_TOP: C, F, H, E
    1, 6, 3, 0 // SIDE_BOTTOM: B, G, D, A
]);

/** Carbon: CONNECTED_SIDES (destiny/src/BoxShape.cpp:189-198): the three sides that meet at each BoxCorner. */
const CONNECTED_SIDES = new Uint8Array([
    1, 2, 5, // A: SIDE_BACK, SIDE_LEFT, SIDE_BOTTOM
    1, 3, 5, // B: SIDE_BACK, SIDE_RIGHT, SIDE_BOTTOM
    1, 2, 4, // C: SIDE_BACK, SIDE_LEFT, SIDE_TOP
    0, 2, 5, // D: SIDE_FRONT, SIDE_LEFT, SIDE_BOTTOM
    1, 3, 4, // E: SIDE_BACK, SIDE_RIGHT, SIDE_TOP
    0, 2, 4, // F: SIDE_FRONT, SIDE_LEFT, SIDE_TOP
    0, 3, 5, // G: SIDE_FRONT, SIDE_RIGHT, SIDE_BOTTOM
    0, 3, 4 // H: SIDE_FRONT, SIDE_RIGHT, SIDE_TOP
]);

/**
 * Carbon: sideMapping (destiny/src/BoxShape.cpp:139-143): the two sides across each edge's slab, the one on the
 * edge's negative end first.
 */
const SIDE_MAPPING = new Uint8Array([
    2, 3, // m_localX: SIDE_LEFT, SIDE_RIGHT
    5, 4, // m_localY: SIDE_BOTTOM, SIDE_TOP
    1, 0 // m_localZ: SIDE_BACK, SIDE_FRONT
]);

// Scratch for collideWithSphere, made once.
const
    POSITION = new Float64Array(3),
    VELOCITY = new Float64Array(3),
    CLOSEST = new Float64Array(3),
    LINE = new Float64Array(4),
    SIDE_A = new Float64Array(3),
    SIDE_B = new Float64Array(3),
    SIDE_C = new Float64Array(3),
    SIDE_D = new Float64Array(3);

// The radius collideWithSphereInto tests, set by its caller. It is not passed as a number: a double handed to a call
// that is not inlined is put on the heap, 16 bytes a call.
const SPHERE_RADIUS = new Float64Array(1);
