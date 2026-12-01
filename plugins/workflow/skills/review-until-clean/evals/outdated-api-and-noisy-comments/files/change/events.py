from datetime import datetime, timedelta
from typing import Dict, List, Optional


def new_event(name):
    return {"name": name}


def stamp(event: Dict) -> Dict:
    # set the created field to the current time
    event["created"] = datetime.utcnow().isoformat()
    # return the event
    return event


def recent(events: List[Dict], hours: int = 24, now: Optional[datetime] = None) -> List[Dict]:
    # get the current time
    now = now or datetime.utcnow()
    # create the result list
    result = []
    # loop over all events
    for e in events:
        # parse the created field
        t = datetime.fromisoformat(e["created"])
        # check if the event is recent
        if now - t <= timedelta(hours=hours):
            # add the event to the result
            result.append(e)
    # return the result
    return result
