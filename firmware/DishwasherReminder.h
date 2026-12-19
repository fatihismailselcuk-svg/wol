#pragma once
#include <stdint.h>
// Transport-independent state machine. Only feed VERIFIED, live appliance snapshots.
// An initial Finished snapshot is not evidence of a new cycle.
class DishwasherReminder {
public:
  enum class Program { Unknown, Idle, Running, Finished };
  enum class Door { Unknown, Closed, Open };
  static constexpr uint32_t RepeatMs=30UL*60*1000;
  static constexpr uint32_t RetryMs=5UL*60*1000;
  void observe(Program program, Door door) {
    if(program==Program::Running) {
      armed_=true; pending_=false; hasAttempt_=false;
    } else if(program==Program::Finished&&armed_) {
      armed_=false; pending_=true; hasAttempt_=false;
    }
    if(door==Door::Open) pending_=false;
    usable_=program!=Program::Unknown&&door==Door::Closed;
  }
  void invalidate(){usable_=false;}
  bool pending() const{return pending_;}
  bool due(uint32_t now) const {
    return pending_&&usable_&&(!hasAttempt_||uint32_t(now-lastAttempt_)>=wait_);
  }
  void recordAttempt(uint32_t now,bool success){
    hasAttempt_=true;lastAttempt_=now;wait_=success?RepeatMs:RetryMs;
  }
private:
  bool armed_=false,pending_=false,usable_=false,hasAttempt_=false;
  uint32_t lastAttempt_=0,wait_=RepeatMs;
};
