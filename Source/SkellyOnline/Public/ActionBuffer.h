#pragma once
#include "AwakeningRules.h"
namespace skelly::input {
using slice::Action;
struct Command { Action action=Action::wait; int note=0; };
// Bounded input buffer. Emergency dodge/return takes precedence; no stale movement
// survives resynchronization. Commands remain queued until the transport accepts them.
class Buffer {
    support::array<Command,8> data_{};
    unsigned size_=0;
    static bool movement(Action a){return a>=Action::north&&a<=Action::east;}
public:
    unsigned size()const{return size_;}
    bool empty()const{return size_==0;}
    Command front()const{return size_?data_[0]:Command{};}
    void clear(){size_=0;}
    void pop(){if(size_){for(unsigned i=1;i<size_;++i)data_[i-1]=data_[i];--size_;}}
    bool push(Action a,int note=0){
        if(static_cast<unsigned>(a)>static_cast<unsigned>(Action::rest)||(a==Action::note&&(note<0||note>11)))return false;
        if(a!=Action::note)note=0;
        if(a==Action::respawn){clear();data_[size_++]={a,note};return true;}
        if(a==Action::dodge){
            if(size_&&data_[0].action==Action::respawn)return false;
            if(size_&&data_[0].action==a)return true;
            if(size_==data_.size())--size_;
            for(unsigned i=size_;i>0;--i)data_[i]=data_[i-1];
            data_[0]={a,note};++size_;return true;
        }
        if(movement(a)&&size_&&movement(data_[size_-1].action)){data_[size_-1]={a,note};return true;}
        if(size_==data_.size())return false;
        data_[size_++]={a,note};return true;
    }
};
}
