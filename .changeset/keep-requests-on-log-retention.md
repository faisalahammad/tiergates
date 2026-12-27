---
'tiergates': patch
---

Log retention now deletes only recorded request and response bodies. Requests, success rate, recovered and failed counts are kept, and so are error messages. Before going back to 1.5.0 or older, set Log retention to "Keep forever": those versions still delete the requests.
