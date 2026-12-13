#pragma once
#include <array>
#include <algorithm>
namespace skelly::audio {
// Smooths independent score stems with frame-rate independent linear slew.
struct ScoreMix {
    std::array<float,3> gains{0.75f,0.03f,0.03f};
    void update(float seconds,bool combat,bool ritual){
        const std::array<float,3> target=ritual?std::array<float,3>{.42f,.03f,.75f}:combat?std::array<float,3>{.55f,.8f,.03f}:std::array<float,3>{.75f,.03f,.03f};
        const float step=std::clamp(seconds,0.f,.25f)*.8f;
        for(unsigned i=0;i<3;++i)gains[i]+=std::clamp(target[i]-gains[i],-step,step);
    }
};
}
