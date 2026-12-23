const pw=require("playwright");const o=pw.chromium.launch.bind(pw.chromium);
pw.chromium.launch=(x={})=>o({...x,channel:"msedge"});
