#pragma once
#include <stdint.h>

// Track only a directly observed running cycle and its completion.
// No appliance control, no flash writes, no inferred completion after reconnect.
class DishwasherCompletion {
public:
  enum class State { Idle, Running, Paused, Finished };
  bool observe(State state, uint32_t unixSeconds) {
    const uint32_t before=finishedAt_;
    if(state==State::Running){
      armed_=true;
      finishedAt_=0;
    }else if(state==State::Finished&&armed_){
      armed_=false;
      finishedAt_=unixSeconds>=1735689600UL?unixSeconds:0;
    }else if(state==State::Idle){
      armed_=false;
    }
    return before!=finishedAt_;
  }
  void invalidate(){armed_=false;}
  uint32_t finishedAt()const{return finishedAt_;}
private:
  bool armed_=false;
  uint32_t finishedAt_=0;
};
