import { describe, expect, it } from "vitest";

import { floorRank, sortRoomsByFloor } from "../floor";

describe("floorRank", () => {
  it("puts the ground floor below the first", () => {
    expect(floorRank("Ground floor")).toBeLessThan(floorRank("First floor"));
  });

  it("reads words and numbers", () => {
    expect(floorRank("Second floor")).toBe(2);
    expect(floorRank("Floor 3")).toBe(3);
    expect(floorRank("Basement")).toBe(-1);
    expect(floorRank("Lower ground floor")).toBeGreaterThan(floorRank("Basement"));
    expect(floorRank("Lower ground floor")).toBeLessThan(floorRank("Ground floor"));
  });

  it("sends unreadable labels to the end", () => {
    expect(floorRank("Mezzanine")).toBeGreaterThan(floorRank("Fourth floor"));
  });
});

describe("sortRoomsByFloor", () => {
  it("orders by floor, then name, without mutating the input", () => {
    const rooms = [
      { floor: "First floor", name: "Everyday Objects" },
      { floor: "Ground floor", name: "Material Worlds" },
      { floor: "Ground floor", name: "Arrivals" },
    ];
    const sorted = sortRoomsByFloor(rooms);
    expect(sorted.map((room) => room.name)).toEqual([
      "Arrivals",
      "Material Worlds",
      "Everyday Objects",
    ]);
    expect(rooms[0].name).toBe("Everyday Objects");
  });
});
