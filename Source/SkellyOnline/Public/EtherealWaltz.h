#pragma once
#include <algorithm>
#include <array>
#include <cstdint>
#include <cmath>
#include <limits>

namespace skelly {

// Cooperative Musical Magic: Ethereal Waltz with optional precision rhythm for accessibility.
inline constexpr int kMaxWaltzDancers = 6;

struct WaltzParticipant {
  std::uint32_t entityId = 0;
  float x = 0.0f;
  float z = 0.0f;
  int resonance = 0;
  bool accessibilityAutoSync = false; // When true, precision timing is optional without penalty
  int timingOffsetMs = 0;             // Measured beat error when precision mode is enabled
  std::uint8_t lastNote = 0;          // 1..4 (D, F, A, C)
  bool consented = false;             // Explicit server-validated opt-in
};

struct WaltzOutcome {
  bool triggered = false;
  int linkedCount = 0;
  int harmonyScore = 0;      // 0..1000
  int resonanceDamage = 0;   // AoE harmonic damage to hostile guardians
  int wardShield = 0;        // Cooperative protective barrier
  int vitalityRestore = 0;   // Party healing wave
  int resonanceCostEach = 0; // Deducted per participant
  int cooldownTicks = 0;
};

struct EtherealWaltzState {
  int activeTicks = 0;
  int cooldownTicks = 0;
  int crescendo = 0; // 0..100
  int completedWaltzes = 0;
};

inline bool is_harmonic_chord(const std::array<std::uint8_t, 3>& notes) {
  // Valid Skelenese triads: D-F-A (1,2,3), F-A-C (2,3,4), D-A-C (1,3,4), A-D-C (3,1,4)
  return (notes[0] == 1 && notes[1] == 2 && notes[2] == 3) ||
         (notes[0] == 2 && notes[1] == 3 && notes[2] == 4) ||
         (notes[0] == 1 && notes[1] == 3 && notes[2] == 4) ||
         (notes[0] == 3 && notes[1] == 1 && notes[2] == 4);
}

inline void tick_waltz(EtherealWaltzState& st) {
  if (st.activeTicks > 0) --st.activeTicks;
  if (st.cooldownTicks > 0) --st.cooldownTicks;
}

inline WaltzOutcome perform_ethereal_waltz(
    EtherealWaltzState& st,
    WaltzParticipant* dancers,
    int count,
    const std::array<std::uint8_t, 3>& chord,
    float linkRadius = 8.5f,
    int casterHarmonyPct = 100) {
  WaltzOutcome out;
  if (st.cooldownTicks > 0 || !dancers || count < 2 || count > kMaxWaltzDancers || !std::isfinite(linkRadius) || linkRadius <= 0 || linkRadius > 100 || casterHarmonyPct < 100 || casterHarmonyPct > 400) return out;
  if (!is_harmonic_chord(chord)) return out;

  const int cost = 24;
  if (dancers[0].resonance < cost || !dancers[0].consented || !dancers[0].entityId || !std::isfinite(dancers[0].x) || !std::isfinite(dancers[0].z)) return out;

  const float cx = dancers[0].x;
  const float cz = dancers[0].z;
  const float r2 = linkRadius * linkRadius;

  int linked = 0;
  int totalPrecision = 0;
  const int capped = count;
  std::array<bool,kMaxWaltzDancers> included{};
  for(int i=0;i<count;++i) for(int j=0;j<i;++j) if(dancers[i].entityId==dancers[j].entityId) return out;

  for (int i = 0; i < capped; ++i) {
    if(!dancers[i].consented || !dancers[i].entityId || !std::isfinite(dancers[i].x) || !std::isfinite(dancers[i].z) || dancers[i].lastNote<1 || dancers[i].lastNote>4) continue;
    const float dx = dancers[i].x - cx;
    const float dz = dancers[i].z - cz;
    if (i > 0 && (dx * dx + dz * dz) > r2) continue;
    if (dancers[i].resonance < cost) continue;
    included[static_cast<std::size_t>(i)]=true;
    ++linked;
    if (dancers[i].accessibilityAutoSync) {
      totalPrecision += 100; // No penalty for accessible auto-sync
    } else {
      const auto err = std::abs(static_cast<std::int64_t>(dancers[i].timingOffsetMs));
      const int score = err <= 45 ? 100 : (err <= 110 ? 84 : 65);
      totalPrecision += score;
    }
  }

  if (linked < 2 || !included[0]) return out;
  for(int i=0;i<count;++i) if(included[static_cast<std::size_t>(i)]) dancers[i].resonance -= cost;

  const int avgPrecision = totalPrecision / linked;
  const int coopMultiplier = 100 + (linked - 1) * 35; // Strong reward for cooperative waltzing
  const int harmony = std::clamp((avgPrecision * coopMultiplier * casterHarmonyPct) / 10000, 50, 1000);

  st.crescendo = std::min(100, st.crescendo + 25 * linked);
  st.activeTicks = 90;
  st.cooldownTicks = 180;
  if(st.completedWaltzes<std::numeric_limits<int>::max()) ++st.completedWaltzes;

  out.triggered = true;
  out.linkedCount = linked;
  out.harmonyScore = harmony;
  out.resonanceDamage = (95 * harmony) / 100 + st.crescendo;
  out.wardShield = (45 * harmony) / 100;
  out.vitalityRestore = (30 * harmony) / 100;
  out.resonanceCostEach = cost;
  out.cooldownTicks = st.cooldownTicks;
  return out;
}

} // namespace skelly
