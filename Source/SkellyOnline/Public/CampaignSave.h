#pragma once
#include "CampaignRules.h"
#include <cstdint>
#include <vector>
#include <utility>
namespace skelly::slice {
// Deterministic, bounded local-save history. Not accepted by online servers.
// Explicit format version; replay rather than raw memory, pointers or ABI-dependent structures.
class CampaignSave {
    Campaign campaign_;
    std::vector<std::uint8_t> commands_;
    static constexpr std::uint32_t version=1;
    static constexpr std::size_t max_actions=100000;
    static std::uint32_t checksum(const std::uint8_t* p,std::size_t n){
        std::uint32_t h=2166136261u; for(std::size_t i=0;i<n;++i){h^=p[i];h*=16777619u;}return h;
    }
    static void append(std::vector<std::uint8_t>& b,std::uint32_t v){for(unsigned i=0;i<4;++i)b.push_back(static_cast<std::uint8_t>(v>>(8*i)));}
    static std::uint32_t get(const std::uint8_t* p){std::uint32_t v=0;for(unsigned i=0;i<4;++i)v|=std::uint32_t(p[i])<<(8*i);return v;}
public:
    static constexpr std::size_t max_bytes=16+2*max_actions;
    const Campaign& campaign()const{return campaign_;}
    std::size_t count()const{return commands_.size()/2;}
    bool full()const{return count()>=max_actions;}
    Result act(Action a,int note=0){
        if(static_cast<unsigned>(a)>static_cast<unsigned>(Action::rest)||note<0||note>11)return Result::invalid;
        if(campaign_.finished()||full())return Result::locked;
        commands_.push_back(static_cast<std::uint8_t>(a));commands_.push_back(static_cast<std::uint8_t>(note));
        return campaign_.act(a,note);
    }
    std::vector<std::uint8_t> save()const{
        std::vector<std::uint8_t> b{'S','K','A','W'};b.reserve(16+commands_.size());append(b,version);append(b,static_cast<std::uint32_t>(count()));
        b.insert(b.end(),commands_.begin(),commands_.end());append(b,checksum(b.data(),b.size()));return b;
    }
    bool load(const std::uint8_t* p,std::size_t n){
        if(!p||n<16||n>max_bytes||p[0]!='S'||p[1]!='K'||p[2]!='A'||p[3]!='W'||get(p+4)!=version)return false;
        const auto count=get(p+8);if(count>max_actions||n!=16+2*std::size_t(count)||get(p+n-4)!=checksum(p,n-4))return false;
        CampaignSave candidate;
        for(std::uint32_t i=0;i<count;++i){auto a=p[12+2*i],note=p[13+2*i];if(a>static_cast<unsigned>(Action::rest)||note>11||candidate.campaign_.finished())return false;candidate.act(static_cast<Action>(a),note);}
        *this=std::move(candidate);return true;
    }
};
}
