#include "CampaignSmoke.h"
#include <iostream>
#include <stdexcept>
using namespace skelly::slice;
int main(){
 unsigned checks=0;auto check=[&](bool ok,const char* m){++checks;if(!ok)throw std::runtime_error(m);};
 CampaignSave session;check(session.act(Action::interact)==Result::accepted,"start");check(session.act(Action::east)==Result::accepted,"move");check(session.act(Action::east)==Result::accepted,"move2");check(session.act(Action::interact)==Result::accepted,"shard");
 auto bytes=session.save();CampaignSave restored;check(restored.load(bytes.data(),bytes.size()),"load");check(restored.save()==bytes,"stable representation");check(restored.campaign().world().player(0).collected==1,"shard restored");
 check(restored.act(Action::east)==session.act(Action::east),"continuation");check(restored.save()==session.save(),"identical continuation");
 const auto prior=restored.save();for(std::size_t i=0;i<bytes.size();++i){auto corrupt=bytes;corrupt[i]^=1;check(!restored.load(corrupt.data(),corrupt.size()),"corruption rejected");check(restored.save()==prior,"transactional load");}
 for(std::size_t i=0;i<bytes.size();++i)check(!restored.load(bytes.data(),i),"truncated input");
 check(restored.act(static_cast<Action>(99))==Result::invalid,"invalid action");check(restored.act(Action::note,-1)==Result::invalid,"invalid note");
 CampaignSave campaign;auto result=run_campaign_smoke(campaign);check(result.success&&result.chapters==3,"full native smoke");check(result.xp==450&&result.relics==3,"campaign rewards");auto finished=campaign.save();CampaignSave replay;check(replay.load(finished.data(),finished.size()),"full campaign restore");check(replay.campaign().finished()&&replay.campaign().xp()==450&&replay.campaign().relics()==3,"full campaign state");check(replay.act(Action::interact)==Result::locked&&replay.save()==finished,"no repeated completion");
 CampaignSave cap;for(unsigned i=0;i<100000;++i)cap.act(Action::wait);check(cap.full()&&cap.act(Action::wait)==Result::locked,"bounded journal");auto full=cap.save();check(full.size()==CampaignSave::max_bytes,"max size");check(replay.load(full.data(),full.size())&&replay.full(),"bounded replay");
 std::cout<<checks<<" checks passed; native smoke "<<result.actions<<" actions, "<<result.chapters<<" chapters, "<<result.xp<<" XP, "<<result.relics<<" relics\n";
}
