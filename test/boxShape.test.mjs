// The tests named `Fixture.Name` are ported from destiny/tests/TestBoxShape.cpp (gtest), with the same names.
// Carbon tests no line intersection and no overlap, so the rest are edge cases worked from destiny/src/BoxShape.cpp.

import { test } from "node:test";
import assert from "node:assert/strict";
import { BoxShape } from "../src/BoxShape.js";
import { BoxShape as barrelBoxShape } from "../src/index.js";

const { BoxCorner, BoxSide } = BoxShape;

const d3 = (x, y, z) => new Float64Array([ x, y, z ]);
// gtest's ASSERT_EQ takes -0 for 0, and a side's normal has either; adding 0 makes every zero +0
const values = (v) => Array.from(v, (x) => x + 0);
const box = (corner, x, y, z) => BoxShape.fromCornerAxes(BoxShape.create(), corner, x, y, z);
const corner = (b, c) => values(BoxShape.getCorner(d3(9, 9, 9), b, c));
const sideNormal = (b, s) => values(BoxShape.getSideNormal(d3(9, 9, 9), b, s));
const outputs = () => ({ point: d3(91, 92, 93), time: new Float64Array([ 94 ]), normal: d3(95, 96, 97) });
const collide = (out, b, position, radius, velocity) =>
    BoxShape.collideWithSphere(out.point, out.time, out.normal, b, position, radius, velocity);

function near(actual, expected, message = "")
{
    for (let i = 0; i < expected.length; i++)
    {
        assert.ok(Math.abs(actual[i] - expected[i]) < 1e-12, `${message} [${i}]: ${actual[i]} != ${expected[i]}`);
    }
}

// UnitCubeTest
const unitCube = () => box(d3(0.0, 0.0, 0.0), d3(1.0, 0.0, 0.0), d3(0.0, 1.0, 0.0), d3(0.0, 0.0, 1.0));
// CubeCollisionTest, GetClosestPointOnBoxTest
const cube10 = () => box(d3(0.0, 0.0, 0.0), d3(10.0, 0.0, 0.0), d3(0.0, 10.0, 0.0), d3(0.0, 0.0, 10.0));
// a quarter turn about Z with unequal edges: x spans +Y, y spans -X, z spans +Z
const turned = () => box([ 10, 20, 30 ], [ 0, 2, 0 ], [ -4, 0, 0 ], [ 0, 0, 6 ]);

test("the barrel exports BoxShape, and its enums carry Carbon's values", () =>
{
    assert.equal(barrelBoxShape, BoxShape);
    assert.deepEqual(Object.values(BoxCorner), [ 0, 1, 2, 3, 4, 5, 6, 7, 8 ]);
    assert.deepEqual(Object.keys(BoxCorner), [ "CORNER_A", "CORNER_B", "CORNER_C", "CORNER_D", "CORNER_E", "CORNER_F",
        "CORNER_G", "CORNER_H", "CORNER_COUNT" ]);
    assert.deepEqual(Object.values(BoxSide), [ 0, 1, 2, 3, 4, 5, 6 ]);
    assert.deepEqual(Object.keys(BoxSide), [ "SIDE_FRONT", "SIDE_BACK", "SIDE_LEFT", "SIDE_RIGHT", "SIDE_TOP",
        "SIDE_BOTTOM", "SIDE_COUNT" ]);
});

test("create gives a zeroed Float64Array of 51, Carbon's default box", () =>
{
    const b = BoxShape.create();
    assert.ok(b instanceof Float64Array);
    assert.equal(b.length, 51);
    assert.ok(b.every((v) => v === 0));
    assert.deepEqual(values(BoxShape.getCenter(d3(9, 9, 9), b)), [ 0, 0, 0 ]);
    assert.equal(BoxShape.radius(b), 0);
});

test("UnitCubeTest.CanCreate", () =>
{
    const b = unitCube();
    assert.deepEqual(values(BoxShape.getAxis(d3(9, 9, 9), b, 0)), [ 1.0, 0.0, 0.0 ]);
    assert.deepEqual(values(BoxShape.getAxis(d3(9, 9, 9), b, 1)), [ 0.0, 1.0, 0.0 ]);
    assert.deepEqual(values(BoxShape.getAxis(d3(9, 9, 9), b, 2)), [ 0.0, 0.0, 1.0 ]);

    assert.deepEqual(corner(b, BoxCorner.CORNER_A), [ 0.0, 0.0, 0.0 ]);
    assert.deepEqual(corner(b, BoxCorner.CORNER_B), [ 1.0, 0.0, 0.0 ]);
    assert.deepEqual(corner(b, BoxCorner.CORNER_C), [ 0.0, 1.0, 0.0 ]);
    assert.deepEqual(corner(b, BoxCorner.CORNER_D), [ 0.0, 0.0, 1.0 ]);

    assert.deepEqual(corner(b, BoxCorner.CORNER_E), [ 1.0, 1.0, 0.0 ]);
    assert.deepEqual(corner(b, BoxCorner.CORNER_F), [ 0.0, 1.0, 1.0 ]);
    assert.deepEqual(corner(b, BoxCorner.CORNER_G), [ 1.0, 0.0, 1.0 ]);
    assert.deepEqual(corner(b, BoxCorner.CORNER_H), [ 1.0, 1.0, 1.0 ]);
});

test("fromCornerAxes: each side's normal points out of the box, on a cube and on a turned box", () =>
{
    const b = unitCube();
    assert.deepEqual(sideNormal(b, BoxSide.SIDE_FRONT), [ 0, 0, 1 ]);
    assert.deepEqual(sideNormal(b, BoxSide.SIDE_BACK), [ 0, 0, -1 ]);
    assert.deepEqual(sideNormal(b, BoxSide.SIDE_LEFT), [ -1, 0, 0 ]);
    assert.deepEqual(sideNormal(b, BoxSide.SIDE_RIGHT), [ 1, 0, 0 ]);
    assert.deepEqual(sideNormal(b, BoxSide.SIDE_TOP), [ 0, 1, 0 ]);
    assert.deepEqual(sideNormal(b, BoxSide.SIDE_BOTTOM), [ 0, -1, 0 ]);

    const t = turned();
    assert.deepEqual(sideNormal(t, BoxSide.SIDE_RIGHT), [ 0, 1, 0 ]);
    assert.deepEqual(sideNormal(t, BoxSide.SIDE_LEFT), [ 0, -1, 0 ]);
    assert.deepEqual(sideNormal(t, BoxSide.SIDE_TOP), [ -1, 0, 0 ]);
    assert.deepEqual(sideNormal(t, BoxSide.SIDE_BOTTOM), [ 1, 0, 0 ]);
    assert.deepEqual(sideNormal(t, BoxSide.SIDE_FRONT), [ 0, 0, 1 ]);
    assert.deepEqual(sideNormal(t, BoxSide.SIDE_BACK), [ 0, 0, -1 ]);
});

test("fromCornerAxes copies its inputs, keeps double, and a box with a flat edge has zero normals beside it", () =>
{
    const c = [ 1e12 + 0.25, 2, 3 ], x = [ 2, 0, 0 ];
    const b = box(c, x, [ 0, 4, 0 ], [ 0, 0, 6 ]);
    c[0] = 0;
    x[0] = 99;
    assert.deepEqual(corner(b, BoxCorner.CORNER_A), [ 1e12 + 0.25, 2, 3 ]);
    assert.deepEqual(corner(b, BoxCorner.CORNER_H), [ 1e12 + 2.25, 6, 9 ]);
    assert.deepEqual(values(BoxShape.getAxis(d3(9, 9, 9), b, 0)), [ 2, 0, 0 ]);
    assert.equal(BoxShape.getCenter(d3(9, 9, 9), b)[0], 1e12 + 1.25);

    const flat = box([ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ]);
    assert.deepEqual(sideNormal(flat, BoxSide.SIDE_FRONT), [ 0, 0, 0 ]);
    assert.deepEqual(sideNormal(flat, BoxSide.SIDE_TOP), [ 0, 0, 0 ]);
    assert.deepEqual(sideNormal(flat, BoxSide.SIDE_LEFT), [ -1, 0, 0 ]);
});

test("UnitCubeTest.GetClosestCornerToPointTopRightBack", () =>
{
    assert.equal(BoxShape.closestCorner(unitCube(), d3(2.0, 2.0, 0.0)), BoxCorner.CORNER_E);
});

test("UnitCubeTest.GetClosestCornerToPointTopRightFront", () =>
{
    assert.equal(BoxShape.closestCorner(unitCube(), d3(2.0, 2.0, 2.0)), BoxCorner.CORNER_H);
});

test("closestCorner finds each of the eight, and the first wins a tie", () =>
{
    const b = unitCube();
    const expected = [ [ -1, -1, -1 ], [ 2, -1, -1 ], [ -1, 2, -1 ], [ -1, -1, 2 ], [ 2, 2, -1 ], [ -1, 2, 2 ],
        [ 2, -1, 2 ], [ 2, 2, 2 ] ];
    for (let i = 0; i < 8; i++)
    {
        assert.equal(BoxShape.closestCorner(b, expected[i]), i);
    }
    // the centre is as near all eight: corner A
    assert.equal(BoxShape.closestCorner(b, [ 0.5, 0.5, 0.5 ]), BoxCorner.CORNER_A);
    // as near B, E, G and H: corner B
    assert.equal(BoxShape.closestCorner(b, [ 2, 0.5, 0.5 ]), BoxCorner.CORNER_B);
});

test("UnitCubeTest.GetCenter", () =>
{
    const out = d3(9, 9, 9);
    assert.equal(BoxShape.getCenter(out, unitCube()), out);
    assert.deepEqual(values(out), [ 0.5, 0.5, 0.5 ]);
});

test("UnitCubeTest.GetBoundingRadius", () =>
{
    assert.equal(BoxShape.radius(unitCube()), Math.sqrt(3.0) / 2.0);
});

test("getCenter and radius on a turned box; the centre subtracts before it adds", () =>
{
    assert.deepEqual(values(BoxShape.getCenter(d3(9, 9, 9), turned())), [ 8, 21, 33 ]);
    assert.equal(BoxShape.radius(turned()), Math.sqrt(56) / 2);
    // A + (H - A) / 2 does not overflow where (A + H) / 2 would
    const far = box([ 1e308, 0, 0 ], [ 0, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ]);
    assert.equal(BoxShape.getCenter(d3(9, 9, 9), far)[0], 1e308);
});

test("GetClosestPointOnBoxTest.CenterOfBox", () =>
{
    const out = d3(9, 9, 9);
    assert.equal(BoxShape.closestPoint(out, cube10(), d3(5.0, 5.0, 5.0)), out);
    assert.deepEqual(values(out), [ 5.0, 5.0, 5.0 ]);
});

test("GetClosestPointOnBoxTest.TopFrontRightCorner", () =>
{
    assert.deepEqual(values(BoxShape.closestPoint(d3(9, 9, 9), cube10(), d3(11.0, 11.0, 11.0))), [ 10.0, 10.0, 10.0 ]);
});

test("GetClosestPointOnBoxTest.Left", () =>
{
    assert.deepEqual(values(BoxShape.closestPoint(d3(9, 9, 9), cube10(), d3(-1.0, 5.0, 5.0))), [ 0.0, 5.0, 5.0 ]);
});

test("GetClosestPointOnBoxTest.Right", () =>
{
    assert.deepEqual(values(BoxShape.closestPoint(d3(9, 9, 9), cube10(), d3(11.0, 5.0, 5.0))), [ 10.0, 5.0, 5.0 ]);
});

test("GetClosestPointOnBoxTest.Top", () =>
{
    assert.deepEqual(values(BoxShape.closestPoint(d3(9, 9, 9), cube10(), d3(5.0, 11.0, 5.0))), [ 5.0, 10.0, 5.0 ]);
});

test("GetClosestPointOnBoxTest.Bottom", () =>
{
    assert.deepEqual(values(BoxShape.closestPoint(d3(9, 9, 9), cube10(), d3(5.0, -1.0, 5.0))), [ 5.0, 0.0, 5.0 ]);
});

test("GetClosestPointOnBoxTest.Back", () =>
{
    assert.deepEqual(values(BoxShape.closestPoint(d3(9, 9, 9), cube10(), d3(5.0, 5.0, -1.0))), [ 5.0, 5.0, 0.0 ]);
});

test("GetClosestPointOnBoxTest.Front", () =>
{
    assert.deepEqual(values(BoxShape.closestPoint(d3(9, 9, 9), cube10(), d3(5.0, 5.0, 11.0))), [ 5.0, 5.0, 10.0 ]);
});

test("closestPoint: an inside point is itself, a turned box clamps on its own edges, out may be the point", () =>
{
    assert.deepEqual(values(BoxShape.closestPoint(d3(9, 9, 9), cube10(), [ 2, 7, 4 ])), [ 2, 7, 4 ]);
    const p = d3(5, 21, 40);
    assert.equal(BoxShape.closestPoint(p, turned(), p), p);
    assert.deepEqual(values(p), [ 6, 21, 36 ]);
    // an edge with no length clamps to the centre along it
    const flat = box([ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 2, 0 ], [ 0, 0, 2 ]);
    assert.deepEqual(values(BoxShape.closestPoint(d3(9, 9, 9), flat, [ 5, 1, 3 ])), [ 0, 1, 2 ]);
});

// ---------------------------------------------------------------------------------------------------------------
// intersectLine
// ---------------------------------------------------------------------------------------------------------------

const lineOutput = () => [ 91, 92, 93, 94 ];

test("intersectLine: straight through, entry and exit sides and distances in units of the direction", () =>
{
    const out = new Float64Array(4);
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ -1, 0.5, 0.5 ], [ 1, 0, 0 ]), true);
    assert.deepEqual(values(out), [ BoxSide.SIDE_LEFT, 1, BoxSide.SIDE_RIGHT, 2 ]);
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ 0.5, 3, 0.5 ], [ 0, -4, 0 ]), true);
    assert.deepEqual(values(out), [ BoxSide.SIDE_TOP, 0.5, BoxSide.SIDE_BOTTOM, 0.75 ]);
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ 0.5, 0.5, -1 ], [ 0, 0, 1 ]), true);
    assert.deepEqual(values(out), [ BoxSide.SIDE_BACK, 1, BoxSide.SIDE_FRONT, 2 ]);
});

test("intersectLine: the direction turns the sides round, and the whole interval may be behind the origin", () =>
{
    const out = lineOutput();
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ 2, 0.5, 0.5 ], [ -2, 0, 0 ]), true);
    assert.deepEqual(out, [ BoxSide.SIDE_RIGHT, 0.5, BoxSide.SIDE_LEFT, 1 ]);
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ 2, 0.5, 0.5 ], [ 2, 0, 0 ]), true);
    assert.deepEqual(out, [ BoxSide.SIDE_LEFT, -1, BoxSide.SIDE_RIGHT, -0.5 ]);
    // from inside: the entry is behind and the exit ahead
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ 0.25, 0.5, 0.5 ], [ 1, 0, 0 ]), true);
    assert.deepEqual(out, [ BoxSide.SIDE_LEFT, -0.25, BoxSide.SIDE_RIGHT, 0.75 ]);
});

test("intersectLine takes the exit side from the exit axis (Carbon known defect CE-504)", () =>
{
    // enters through the left side and leaves through the top; Carbon reports SIDE_RIGHT for the exit
    const out = lineOutput();
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ -1, 0.25, 0.5 ], [ 2, 1, 0 ]), true);
    assert.deepEqual(out, [ BoxSide.SIDE_LEFT, 0.5, BoxSide.SIDE_TOP, 0.75 ]);
    // and the other way along the same line: in through the top, out through the left
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ 1, 1.25, 0.5 ], [ -2, -1, 0 ]), true);
    assert.deepEqual(out, [ BoxSide.SIDE_TOP, 0.25, BoxSide.SIDE_LEFT, 0.5 ]);
});

test("intersectLine misses when it runs parallel to a slab outside it (Carbon known defect CE-504)", () =>
{
    const out = lineOutput();
    // beside the box along Z; Carbon reports a hit
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ 2, 0.5, -1 ], [ 0, 0, 1 ]), false);
    // a direction with no length, from outside
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ 10, 20, 30 ], [ 0, 0, 0 ]), false);
    assert.deepEqual(out, lineOutput(), "a parallel miss writes nothing");
    // parallel to a slab and inside it still hits
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ 0.5, 0.5, -1 ], [ 0, 0, 1 ]), true);
    // on the slab's face counts as inside it
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ 1, 0.5, -1 ], [ 0, 0, 1 ]), true);
    assert.deepEqual(out, [ BoxSide.SIDE_BACK, 1, BoxSide.SIDE_FRONT, 2 ]);
});

test("intersectLine: a direction with no length from inside the box hits with unbounded distances, as Carbon does", () =>
{
    const out = lineOutput();
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ 0.5, 0.5, 0.5 ], [ 0, 0, 0 ]), true);
    assert.deepEqual(out, [ BoxSide.SIDE_LEFT, -Number.MAX_VALUE, BoxSide.SIDE_RIGHT, Number.MAX_VALUE ]);
});

test("intersectLine: a line that only touches an edge misses, writing the distances and not the sides", () =>
{
    const out = lineOutput();
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ -1, 0, 0.5 ], [ 1, 1, 0 ]), false);
    assert.deepEqual(out, [ 91, 1, 93, 1 ]);
    // a line that passes the box crossing slabs in the wrong order
    assert.equal(BoxShape.intersectLine(out, unitCube(), [ -1, 2, 0.5 ], [ 1, 1, 0 ]), false);
    assert.deepEqual(out, [ 91, 1, 93, -1 ]);
});

test("intersectLine on a turned box with unequal edges", () =>
{
    const out = lineOutput();
    // along world Y, which is the box's X edge: in through its left (low Y) and out through its right
    assert.equal(BoxShape.intersectLine(out, turned(), [ 8, 18, 33 ], [ 0, 1, 0 ]), true);
    assert.deepEqual(out, [ BoxSide.SIDE_LEFT, 2, BoxSide.SIDE_RIGHT, 4 ]);
    // along world X, against the box's Y edge: in through its bottom (high X) from the far side
    assert.equal(BoxShape.intersectLine(out, turned(), [ 12, 21, 33 ], [ -1, 0, 0 ]), true);
    assert.deepEqual(out, [ BoxSide.SIDE_BOTTOM, 2, BoxSide.SIDE_TOP, 6 ]);
});

// ---------------------------------------------------------------------------------------------------------------
// collideWithSphere
// ---------------------------------------------------------------------------------------------------------------

test("CubeCollisionTest.FrontCenter", () =>
{
    const out = outputs();
    assert.equal(collide(out, cube10(), d3(5.0, 5.0, 16.0), 1.0, d3(0.0, 0.0, -10.0)), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(values(out.point), [ 5.0, 5.0, 10.0 ]);
    assert.deepEqual(values(out.normal), [ 0.0, 0.0, 1.0 ]);
});

test("CubeCollisionTest.BackCenter", () =>
{
    const out = outputs();
    assert.equal(collide(out, cube10(), d3(5.0, 5.0, -6.0), 1.0, d3(0.0, 0.0, 10.0)), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(values(out.point), [ 5.0, 5.0, 0.0 ]);
    assert.deepEqual(values(out.normal), [ 0.0, 0.0, -1.0 ]);
});

test("CubeCollisionTest.LeftCenter", () =>
{
    const out = outputs();
    assert.equal(collide(out, cube10(), d3(-6.0, 5.0, 5.0), 1.0, d3(10.0, 0.0, 0.0)), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(values(out.point), [ 0.0, 5.0, 5.0 ]);
    assert.deepEqual(values(out.normal), [ -1.0, 0.0, 0.0 ]);
});

test("CubeCollisionTest.RightCenter", () =>
{
    const out = outputs();
    assert.equal(collide(out, cube10(), d3(16.0, 5.0, 5.0), 1.0, d3(-10.0, 0.0, 0.0)), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(values(out.point), [ 10.0, 5.0, 5.0 ]);
    assert.deepEqual(values(out.normal), [ 1.0, 0.0, 0.0 ]);
});

test("CubeCollisionTest.TopCenter", () =>
{
    const out = outputs();
    assert.equal(collide(out, cube10(), d3(5.0, 16.0, 5.0), 1.0, d3(0.0, -10.0, 0.0)), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(values(out.point), [ 5.0, 10.0, 5.0 ]);
    assert.deepEqual(values(out.normal), [ 0.0, 1.0, 0.0 ]);
});

test("CubeCollisionTest.BottomCenter", () =>
{
    const out = outputs();
    assert.equal(collide(out, cube10(), d3(5.0, -6.0, 5.0), 1.0, d3(0.0, 10.0, 0.0)), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(values(out.point), [ 5.0, 0.0, 5.0 ]);
    assert.deepEqual(values(out.normal), [ 0.0, -1.0, 0.0 ]);
});

test("collideWithSphere: a sweep onto a turned box with unequal edges", () =>
{
    const out = outputs();
    assert.equal(collide(out, turned(), [ 8, 24, 33 ], 1, [ 0, -4, 0 ]), true);
    assert.equal(out.time[0], 0.25);
    near(out.point, [ 8, 22, 33 ]);
    near(out.normal, [ 0, 1, 0 ]);
});

test("collideWithSphere: a sweep that stops short, one moving away and one passing wide all miss", () =>
{
    const out = outputs();
    assert.equal(collide(out, cube10(), [ 5, 5, 16 ], 1, [ 0, 0, -4 ]), false);
    assert.equal(collide(out, cube10(), [ 5, 5, 16 ], 1, [ 0, 0, 10 ]), false);
    assert.equal(collide(out, cube10(), [ 5, 30, 16 ], 1, [ 0, 0, -10 ]), false);
    assert.equal(collide(out, cube10(), [ 5, 5, 16 ], 1, [ 0, 0, 0 ]), false);
});

test("collideWithSphere: a sweep onto an edge of the box gives the normal from the edge to the centre", () =>
{
    const out = outputs();
    // down onto the top front edge, the centre one unit in front of the front side's plane
    assert.equal(collide(out, cube10(), [ 5, 15, 11 ], Math.SQRT2, [ 0, -10, 0 ]), true);
    near(out.point, [ 5, 10, 10 ]);
    near(out.time, [ 0.4 ]);
    near(out.normal, [ 0, Math.SQRT1_2, Math.SQRT1_2 ]);
});

test("collideWithSphere: a sphere at rest inside is pushed out of the nearest side at the closest corner, time 0", () =>
{
    const out = outputs();
    assert.equal(collide(out, unitCube(), [ 0.5, 0.5, 0.5 ], 0.1, [ 0, 0, 0 ]), true);
    assert.equal(out.time[0], 0);
    assert.deepEqual(values(out.point), [ 91, 92, 93 ], "collisionPoint is not written on overlap");
    // corner A's sides are back, left and bottom; all are 0.6 from the sphere's far point and the first wins
    near(out.normal, [ 0, 0, -0.6 ]);
    // nearer the left side
    assert.equal(collide(out, unitCube(), [ 0.2, 0.4, 0.4 ], 0.1, [ 0, 0, 0 ]), true);
    near(out.normal, [ -0.3, 0, 0 ]);
});

test("collideWithSphere: a moving sphere inside leaves by the side its line reaches soonest, the exit on a tie", () =>
{
    const out = outputs();
    // at the centre the entry and exit are as far: the exit, the right side
    assert.equal(collide(out, unitCube(), [ 0.5, 0.5, 0.5 ], 0.1, [ 1, 0, 0 ]), true);
    near(out.normal, [ 0.5, 0, 0 ]);
    assert.equal(out.time[0], 0);
    assert.deepEqual(values(out.point), [ 91, 92, 93 ]);
    // nearer where it came in: back out of the left side, by the distance to it
    assert.equal(collide(out, unitCube(), [ 0.2, 0.5, 0.5 ], 0.1, [ 1, 0, 0 ]), true);
    near(out.normal, [ -0.2, 0, 0 ]);
    // the distance scales with the speed: the same push at twice the velocity
    assert.equal(collide(out, unitCube(), [ 0.2, 0.5, 0.5 ], 0.1, [ 2, 0, 0 ]), true);
    near(out.normal, [ -0.2, 0, 0 ]);
});

test("collideWithSphere: a moving sphere inside that leaves through another side pair is pushed out of that side (Carbon known defect CE-504)", () =>
{
    // near the top, moving up and right: the line came in through the left side (0.5 back) and leaves through
    // the top (0.1 ahead). Carbon names the exit from the entry axis, SIDE_RIGHT, and pushes the sphere sideways.
    const out = outputs();
    const line = [ 0, 0, 0, 0 ];
    assert.equal(BoxShape.intersectLine(line, unitCube(), [ 0.5, 0.9, 0.5 ], [ 1, 1, 0 ]), true);
    near(line, [ BoxSide.SIDE_LEFT, -0.5, BoxSide.SIDE_TOP, 0.1 ]);
    assert.equal(collide(out, unitCube(), [ 0.5, 0.9, 0.5 ], 0.05, [ 1, 1, 0 ]), true);
    assert.equal(out.time[0], 0);
    near(out.normal, [ 0, 0.1 * Math.SQRT2, 0 ]);
});

test("collideWithSphere: the push out of the box is never shorter than 1e-5", () =>
{
    const out = outputs();
    // the centre on the left side, moving in
    assert.equal(collide(out, unitCube(), [ 0, 0.5, 0.5 ], 0.1, [ 1, 0, 0 ]), true);
    near(out.normal, [ -1e-5, 0, 0 ]);
    assert.deepEqual(values(out.point), [ 91, 92, 93 ]);
});

test("collideWithSphere: a sphere whose centre is outside but overlaps is pushed back by the depth", () =>
{
    const out = outputs();
    assert.equal(collide(out, unitCube(), [ -0.05, 0.5, 0.5 ], 0.1, [ 0, 0, 0 ]), true);
    near(out.normal, [ -0.05, 0, 0 ]);
    assert.equal(out.time[0], 0);
    assert.deepEqual(values(out.point), [ 91, 92, 93 ]);
    // over a corner: along the diagonal from the corner
    assert.equal(collide(out, unitCube(), [ -0.03, -0.04, 0.5 ], 0.1, [ 5, 5, 5 ]), true);
    near(out.normal, [ -0.03, -0.04, 0 ]);
});

test("collideWithSphere: beyond three sides but clear of the corner is a miss that leaves the offset in normal", () =>
{
    const out = outputs();
    assert.equal(collide(out, unitCube(), [ -0.09, -0.09, 0.5 ], 0.1, [ 0, 0, 0 ]), false);
    near(out.normal, [ -0.09, -0.09, 0 ]);
    assert.equal(out.time[0], 94);
    assert.deepEqual(values(out.point), [ 91, 92, 93 ]);
});

test("collideWithSphere reads its inputs before it writes: outputs may be the position and the velocity", () =>
{
    // overlap: normal over the velocity, point over the position
    const velocity = d3(1, 0, 0), position = d3(0.5, 0.5, 0.5), time = new Float64Array([ 94 ]);
    assert.equal(BoxShape.collideWithSphere(position, time, velocity, unitCube(), position, 0.1, velocity), true);
    near(velocity, [ 0.5, 0, 0 ]);
    assert.deepEqual(values(position), [ 0.5, 0.5, 0.5 ]);

    // overlap from outside: normal over the position
    const outside = d3(-0.05, 0.5, 0.5);
    assert.equal(BoxShape.collideWithSphere(d3(9, 9, 9), time, outside, unitCube(), outside, 0.1, [ 0, 0, 0 ]), true);
    near(outside, [ -0.05, 0, 0 ]);

    // a sweep: point over the position, normal over the velocity
    const p = d3(5, 5, 16), v = d3(0, 0, -10);
    assert.equal(BoxShape.collideWithSphere(p, time, v, cube10(), p, 1, v), true);
    assert.equal(time[0], 0.5);
    assert.deepEqual(values(p), [ 5, 5, 10 ]);
    assert.deepEqual(values(v), [ 0, 0, 1 ]);
});

test("collideWithSphere does not change the box", () =>
{
    const b = cube10(), before = values(b);
    const out = outputs();
    collide(out, b, [ 5, 5, 16 ], 1, [ 0, 0, -10 ]);
    collide(out, b, [ 5, 5, 5 ], 1, [ 1, 2, 3 ]);
    collide(out, b, [ -0.5, 5, 5 ], 1, [ 0, 0, 0 ]);
    assert.deepEqual(values(b), before);
});
