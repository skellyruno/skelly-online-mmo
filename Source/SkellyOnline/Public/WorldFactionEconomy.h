#pragma once
#include <algorithm>
#include <array>
#include <cstdint>

namespace skelly {

// Factions, Civilization Rebuilding Projects, and Dynamic Regional Supply/Demand Trade.
enum class FactionId : std::uint8_t {
  KeepersOfTheCycle = 0,
  ResonanceArtisans = 1,
  HollowWardens = 2
};

inline constexpr int kFactionCount = 3;
inline constexpr int kStructureCount = 5;

enum class SettlementStructure : std::uint8_t {
  CentralBeacon = 0,
  ArtisanWorkshop = 1,
  MoonlitWatchtower = 2,
  ResonanceSpire = 3,
  SanctuaryHall = 4
};

struct StructureRecipe {
  int timber = 0;
  int stone = 0;
  int echoShards = 0;
  int requiredFactionStanding = 0;
  FactionId faction = FactionId::KeepersOfTheCycle;
};

struct WorldEconomyState {
  std::array<int, kFactionCount> standing = {0, 0, 0};
  std::array<bool, kStructureCount> built = {false, false, false, false, false};
  int regionalTimberSupply = 50; // 0..200 (higher supply lowers price)
  int regionalStoneSupply = 50;
  int regionalEchoSupply = 30;
  int guildTreasuryMarks = 0;
};

inline StructureRecipe structure_recipe(SettlementStructure st) {
  switch (st) {
    case SettlementStructure::CentralBeacon:     return {2, 2, 2, 0,   FactionId::KeepersOfTheCycle};
    case SettlementStructure::ArtisanWorkshop:   return {4, 3, 0, 10,  FactionId::ResonanceArtisans};
    case SettlementStructure::MoonlitWatchtower: return {6, 8, 2, 25,  FactionId::HollowWardens};
    case SettlementStructure::ResonanceSpire:    return {4, 10, 8, 45, FactionId::ResonanceArtisans};
    case SettlementStructure::SanctuaryHall:     return {12, 14, 10, 75, FactionId::KeepersOfTheCycle};
  }
  return {};
}

// Dynamic market price in Road Marks based on regional supply (bounded [1, 20]).
inline int compute_market_price(int basePrice, int regionalSupply) {
  const int clamped = std::clamp(regionalSupply, 0, 200);
  // Supply 50 = 1.0x; Supply 0 = 1.5x; Supply 200 = 0.5x
  const int multPct = clamped <= 50 ? 150-clamped : 100-(clamped-50)/3;
  return std::clamp((std::clamp(basePrice,1,20) * multPct + 50) / 100, 1, 20);
}

inline bool construct_settlement_structure(
    WorldEconomyState& econ,
    SettlementStructure st,
    int& timber,
    int& stone,
    int& echoShards) {
  const std::size_t idx = static_cast<std::size_t>(st);
  if (idx >= kStructureCount || econ.built[idx] || (idx>0 && !econ.built[idx-1])) return false;
  const StructureRecipe r = structure_recipe(st);
  if (econ.standing[static_cast<std::size_t>(r.faction)] < r.requiredFactionStanding) return false;
  if (timber < r.timber || stone < r.stone || echoShards < r.echoShards) return false;

  timber -= r.timber;
  stone -= r.stone;
  echoShards -= r.echoShards;
  econ.built[idx] = true;
  econ.standing[static_cast<std::size_t>(r.faction)] = std::min(1000, std::clamp(econ.standing[static_cast<std::size_t>(r.faction)],0,1000)+20);
  econ.guildTreasuryMarks = std::clamp(econ.guildTreasuryMarks,0,1000000-15)+15;
  return true;
}

inline int built_structure_count(const WorldEconomyState& econ) {
  int c = 0;
  for (bool b : econ.built) if (b) ++c;
  return c;
}

} // namespace skelly
