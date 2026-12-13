// Musical phrase experiment: ordered relative intervals, not a final combat balance.
#include <array>
#include <cstdint>
#include <iostream>
#include <stdexcept>

namespace skelly {
enum class Phrase { pending, invalid, replay, major, minor, unresolved };
class Resonance {
    std::array<int, 3> notes{};
    unsigned count = 0;
    std::uint64_t last_sequence = 0;
public:
    // One instance per authenticated actor. No client timestamps or audio analysis.
    // No timing requirement: the same sequence works with visual or audio cues.
    Phrase add(std::uint64_t sequence, int pitch_class) {
        if (sequence == 0 || pitch_class < 0 || pitch_class > 11) return Phrase::invalid;
        if (sequence <= last_sequence) return Phrase::replay;
        last_sequence = sequence;
        notes[count++] = pitch_class;
        if (count != 3) return Phrase::pending;
        count = 0;
        const auto third = (notes[1] - notes[0] + 12) % 12;
        const auto fifth = (notes[2] - notes[0] + 12) % 12;
        if (fifth == 7 && third == 4) return Phrase::major;
        if (fifth == 7 && third == 3) return Phrase::minor;
        return Phrase::unresolved;
    }
    void clear_phrase() { count = 0; } // e.g. death/zone transition; keep replay guard
};
}
#ifdef SKELLY_RESONANCE_TEST
int main() {
    using namespace skelly;
    int checks = 0;
    auto check = [&](bool ok) { ++checks; if (!ok) throw std::runtime_error("resonance check failed"); };
    for (int root = 0; root < 12; ++root) {
        Resonance a, b;
        check(a.add(1, root) == Phrase::pending);
        check(b.add(1, root) == Phrase::pending);
        check(a.add(2, (root + 4) % 12) == Phrase::pending);
        check(b.add(2, (root + 3) % 12) == Phrase::pending);
        check(a.add(3, (root + 7) % 12) == Phrase::major);
        check(b.add(3, (root + 7) % 12) == Phrase::minor);
    }
    Resonance r;
    check(r.add(0, 0) == Phrase::invalid);
    check(r.add(1, -1) == Phrase::invalid);
    check(r.add(1, 12) == Phrase::invalid);
    check(r.add(1, 0) == Phrase::pending);
    check(r.add(1, 4) == Phrase::replay);
    check(r.add(2, 0) == Phrase::pending);
    check(r.add(3, 0) == Phrase::unresolved);
    check(r.add(4, 0) == Phrase::pending);
    r.clear_phrase();
    check(r.add(4, 4) == Phrase::replay);
    check(r.add(5, 2) == Phrase::pending);
    check(r.add(6, 5) == Phrase::pending);
    check(r.add(7, 9) == Phrase::minor);
    std::cout << checks << " checks passed\n";
}
#endif
