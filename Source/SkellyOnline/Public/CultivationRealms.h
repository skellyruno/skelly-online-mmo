#pragma once
#if defined(__wasm__)
#include "ActionWasmStd.h"
#else
#include <algorithm>
#include <array>
#include <cstdint>
#endif

namespace skelly {

// Provisional names for the Seven Cultivation Realms (9 stages each = 63 stages).
// Pure portable C++17 (no UE/STL runtime allocations) for Unreal, server, and WASM parity.
enum class CultivationRealm : std::uint8_t {
  Awakening = 0,     // Realm 1: Awakening of residual soul resonance
  LockIn = 1,   // Realm 2: Reinforcing the osseous vessel
  Resonant = 2,    // Realm 3: Opening harmonic channels
  Runeir = 3,   // Realm 4: Attuning to the Veil between worlds
  Ghostwalker = 4,     // Realm 5: Harmonizing with ancestral echoes
  Ascendant = 5, // Realm 6: Commanding ancient chapel & altar power
  Eraforger = 6     // Realm 7: Transcending form; eligible for Reincarnation
};

inline constexpr int kRealmCount = 7;
inline constexpr int kLevelsPerRealm = 9;

struct CultivationBonuses {
  int bonusVitality = 0;
  int bonusPulse = 0;
  int bonusResonance = 0;
  int waltzHarmonyPct = 100; // 100 = 1.00x
  int unlockedRegionTier = 1;
};

struct CultivationState {
  std::uint8_t realm = 0;          // 0..6
  std::uint8_t level = 1;          // 1..9
  std::int32_t spiritualQi = 0;    // Current realm cultivation energy
  std::uint8_t trialMask = 0;      // Bitmask of completed realm breakthrough trials (bits 0..6)
  std::uint16_t masteryNotes = 0;  // Musical Resonance mastery earned via combat/rituals
  std::uint8_t relicsAttuned = 0;  // Attuned ancient relics
  std::uint8_t reincarnations = 0; // Completed Cycles of Form (0..9)
};

inline const char* realm_name(std::uint8_t realm) {
  static constexpr std::array<const char*, kRealmCount> kNames = {
      "Awakening", "Lock-In", "Resonant", "Runeir",
      "Ghostwalker", "Ascendant", "Eraforger"};
  return kNames[std::min<std::size_t>(realm, kRealmCount - 1)];
}

inline int qi_required_for_next_level(const CultivationState& s) {
  const int r = std::clamp<int>(s.realm, 0, kRealmCount - 1);
  const int lv = std::clamp<int>(s.level, 1, kLevelsPerRealm);
  return 100 + r * 180 + (lv - 1) * (45 + r * 20);
}

inline int mastery_required_for_breakthrough(std::uint8_t realm) {
  return 9 + static_cast<int>(realm) * 18;
}

inline int relics_required_for_breakthrough(std::uint8_t realm) {
  return 1 + static_cast<int>(realm);
}

// Award cultivation Qi (capped at Stage 9 until a Breakthrough Trial is completed — prevents pure XP grinding).
inline bool cultivate_qi(CultivationState& s, int amount) {
  if (amount <= 0 || s.realm >= kRealmCount || s.level < 1 || s.level > kLevelsPerRealm || s.reincarnations > 9 || s.spiritualQi < 0) return false;
  const int multPct = 100 + static_cast<int>(s.reincarnations) * 15;
  s.spiritualQi = static_cast<std::int32_t>(std::min<std::int64_t>(1000000, std::int64_t(s.spiritualQi) + std::int64_t(amount) * multPct / 100));
  bool leveled = false;
  while (s.level < kLevelsPerRealm) {
    const int req = qi_required_for_next_level(s);
    if (s.spiritualQi < req) break;
    s.spiritualQi -= req;
    ++s.level;
    leveled = true;
  }
  const int cap = qi_required_for_next_level(s);
  if (s.level >= kLevelsPerRealm && s.spiritualQi > cap) {
    s.spiritualQi = cap;
  }
  return leveled;
}

inline void record_breakthrough_trial(CultivationState& s, std::uint8_t realmIndex) {
  if (realmIndex < kRealmCount && realmIndex == s.realm) {
    s.trialMask = static_cast<std::uint8_t>(s.trialMask | (1u << realmIndex));
  }
}

inline bool can_breakthrough_realm(const CultivationState& s) {
  if (s.realm >= kRealmCount - 1) return false;
  if (s.level != kLevelsPerRealm) return false;
  if (s.spiritualQi < qi_required_for_next_level(s)) return false;
  if ((s.trialMask & (1u << s.realm)) == 0) return false;
  if (s.masteryNotes < mastery_required_for_breakthrough(s.realm)) return false;
  if (s.relicsAttuned < relics_required_for_breakthrough(s.realm)) return false;
  return true;
}

inline bool attempt_breakthrough_realm(CultivationState& s) {
  if (!can_breakthrough_realm(s)) return false;
  s.spiritualQi = 0;
  ++s.realm;
  s.level = 1;
  return true;
}

inline bool can_reincarnate(const CultivationState& s) {
  return s.realm == kRealmCount - 1 && s.level == kLevelsPerRealm &&
         (s.trialMask & (1u << (kRealmCount - 1))) != 0 && s.reincarnations < 9 &&
         s.spiritualQi >= qi_required_for_next_level(s) && s.masteryNotes >= mastery_required_for_breakthrough(s.realm) && s.relicsAttuned >= relics_required_for_breakthrough(s.realm);
}

// Reincarnation resets vessel realm to Awakening Lv 1 while preserving mastery & granting permanent Cycle resonance.
inline bool perform_reincarnation(CultivationState& s) {
  if (!can_reincarnate(s)) return false;
  ++s.reincarnations;
  s.realm = 0;
  s.level = 1;
  s.spiritualQi = 0;
  s.trialMask = 0;
  return true;
}

inline CultivationBonuses compute_cultivation_bonuses(const CultivationState& s) {
  const int totalStage = static_cast<int>(s.realm) * kLevelsPerRealm + static_cast<int>(s.level) - 1;
  const int cycleBonus = static_cast<int>(s.reincarnations);
  CultivationBonuses b;
  b.bonusVitality = totalStage * 8 + cycleBonus * 45;
  b.bonusPulse = totalStage * 4 + cycleBonus * 22;
  b.bonusResonance = totalStage * 5 + cycleBonus * 25;
  b.waltzHarmonyPct = 100 + static_cast<int>(s.realm) * 12 + cycleBonus * 15;
  b.unlockedRegionTier = 1 + static_cast<int>(s.realm);
  return b;
}

} // namespace skelly
