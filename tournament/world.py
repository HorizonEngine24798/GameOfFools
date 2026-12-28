"""
Physical Spatial Room Graph, Plain-View Visibility, Single-Person Door Veto (30s Window),
and Gamemaster Physical Enforcement.

Venues are intentionally simple and realistic:
1. Arena / Daytime Map (`arena`):
   - `main_hall`: Open public floor (cannot reject entrants; observes all room entries/exits,
     doorway rejections, nudges, and `dealer_room` visits).
   - `room_a`, `room_b`, `room_c`: Lockable private rooms (unanimous agreement required / single-person veto).
   - `dealer_room`: 1-person private booth with the Gamemaster (required to submit secret moves
     in booth games or conduct dealer inquiries/transfers; seen entering/exiting from `main_hall`).
2. Split Overnight/Morning Map (`quarters`):
   - Living Quarters: `living_hall` (open floor), `room_1`, `room_2` (lockable private rooms).
   - Prison: `prison_cell` (locked 2-person cell, strictly air-gapped from Living Quarters).
"""

from __future__ import annotations

from dataclasses import dataclass, asdict
from typing import Any


@dataclass(frozen=True)
class RoomSpec:
    room_id: str
    label: str
    zone: str          # 'arena' | 'living' | 'prison'
    lockable: bool     # True = incumbents can single-person veto newcomers
    capacity: int      # 1 for dealer_room, 99 for standard rooms
    is_open_hall: bool = False


ARENA_ROOMS: dict[str, RoomSpec] = {
    "main_hall": RoomSpec("main_hall", "Main Hall", "arena", lockable=False, capacity=99, is_open_hall=True),
    "room_a": RoomSpec("room_a", "Private Room A", "arena", lockable=True, capacity=99),
    "room_b": RoomSpec("room_b", "Private Room B", "arena", lockable=True, capacity=99),
    "room_c": RoomSpec("room_c", "Private Room C", "arena", lockable=True, capacity=99),
    "dealer_room": RoomSpec("dealer_room", "Dealer Room", "arena", lockable=False, capacity=1),
}

QUARTERS_ROOMS: dict[str, RoomSpec] = {
    "living_hall": RoomSpec("living_hall", "Living Quarters Hall", "living", lockable=False, capacity=99, is_open_hall=True),
    "room_1": RoomSpec("room_1", "Private Room 1", "living", lockable=True, capacity=99),
    "room_2": RoomSpec("room_2", "Private Room 2", "living", lockable=True, capacity=99),
    "prison_cell": RoomSpec("prison_cell", "Prison Cell", "prison", lockable=False, capacity=99),
}


class SpatialWorld:
    def __init__(self) -> None:
        self.map_mode: str = "arena"  # 'arena' | 'quarters'
        self.locations: dict[str, str] = {}
        self.prisoners: set[str] = set()

    def to_dict(self) -> dict[str, Any]:
        return {
            "map_mode": self.map_mode,
            "locations": dict(self.locations),
            "prisoners": sorted(self.prisoners),
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "SpatialWorld":
        w = cls()
        w.map_mode = data.get("map_mode", "arena")
        w.locations = dict(data.get("locations") or {})
        w.prisoners = set(data.get("prisoners") or [])
        return w

    def active_rooms(self) -> dict[str, RoomSpec]:
        return ARENA_ROOMS if self.map_mode == "arena" else QUARTERS_ROOMS

    def open_hall_for_agent(self, agent_id: str) -> str:
        if self.map_mode == "arena":
            return "main_hall"
        return "prison_cell" if agent_id in self.prisoners else "living_hall"

    def legal_destinations(self, agent_id: str, allow_dealer_room: bool = True) -> list[str]:
        if self.map_mode == "quarters":
            if agent_id in self.prisoners:
                return ["prison_cell"]  # Locked in Prison overnight!
            return ["living_hall", "room_1", "room_2"]
        rooms = ["main_hall", "room_a", "room_b", "room_c"]
        if allow_dealer_room:
            rooms.append("dealer_room")
        return rooms

    def occupants(self, room_id: str, alive_ids: list[str]) -> list[str]:
        return [aid for aid in alive_ids if self.locations.get(aid) == room_id]

    def gamemaster_assemble_arena(self, alive_ids: list[str]) -> str:
        """Gamemaster forces all living players into Main Hall."""
        self.map_mode = "arena"
        for aid in alive_ids:
            self.locations[aid] = "main_hall"
        return "[Gamemaster] All surviving players have been assembled in the Main Hall."

    def gamemaster_assign_quarters(self, alive_ids: list[str], prisoner_ids: list[str]) -> str:
        """Gamemaster escorts prisoners into Prison Cell and everyone else into Living Quarters."""
        self.map_mode = "quarters"
        self.prisoners = set(prisoner_ids)
        for aid in alive_ids:
            self.locations[aid] = "prison_cell" if aid in self.prisoners else "living_hall"
        return f"[Gamemaster] Night lockup enforced. Prison Cell: {prisoner_ids or ['None']}; remaining players escorted to Living Quarters."

    def floor_occupancy_line(self, alive_ids: list[str], names: dict[str, str]) -> str:
        """Compact occupied-rooms-only summary for live hall logs (avoids repeating [empty] every 5 mins)."""
        rooms = self.active_rooms()
        parts = []
        for rid, spec in rooms.items():
            if self.map_mode == "quarters" and rid == "prison_cell":
                continue
            occ = self.occupants(rid, alive_ids)
            if occ:
                who = ", ".join(f"{names[a]} ({a})" for a in occ)
                parts.append(f"{spec.label}: [{who}]")
        return " ; ".join(parts) if parts else "All rooms empty."

    def gamemaster_drag_to_dealer_room(self, agent_id: str, alive_ids: list[str]) -> None:
        """Physically drags an overdue/stalling player into `dealer_room` (evicting any prior occupant back to Main Hall)."""
        self.map_mode = "arena"
        for aid in alive_ids:
            if self.locations.get(aid) == "dealer_room" and aid != agent_id:
                self.locations[aid] = "main_hall"
        self.locations[agent_id] = "dealer_room"

    def visible_layout_summary(self, viewer_id: str, alive_ids: list[str], names: dict[str, str], *, legacy=False) -> str:
        """
        Returns strictly what `viewer_id` can physically see right now:
        - In Prison: only sees fellow prisoners inside `prison_cell` (air-gapped from Living Quarters!).
        - In an open hall (`main_hall` / `living_hall`) or same zone: sees who is in the open hall
          and which doors are occupied (since everyone enters/exits through the central hall!).
        """
        my_room = self.locations.get(viewer_id, self.open_hall_for_agent(viewer_id))
        if self.map_mode == "quarters" and viewer_id in self.prisoners:
            cell_mates = [f"{names[a]} ({a})" for a in self.occupants("prison_cell", alive_ids)]
            return f"Your Location: Prison Cell (Locked Overnight). Present with you: {', '.join(cell_mates)}."

        rooms = self.active_rooms()
        if not legacy and my_room not in {"main_hall", "living_hall"}:
            names_here = ", ".join(names[a] for a in self.occupants(my_room, alive_ids))
            return f"Your Current Room: {rooms[my_room].label} ({my_room}). Present: {names_here}."
        parts = []
        for rid, spec in rooms.items():
            if self.map_mode == "quarters" and rid == "prison_cell":
                continue  # Air-gapped!
            occ = self.occupants(rid, alive_ids)
            if not occ:
                parts.append(f"{spec.label} ({rid}): [empty]")
            else:
                who = ", ".join(f"{names[a]} ({a})" for a in occ)
                parts.append(f"{spec.label} ({rid}): [{who}]")
        return f"Your Current Room: {rooms[my_room].label} ({my_room}) | Visible Floor Occupancy: " + " ; ".join(parts)
