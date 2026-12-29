'use strict';

const sampleCSV = `SKU,Item name,Bin,Quantity,Unit price
WH-1001,Cotton gloves,A-01,48,3.20
WH-1002,Measuring tape,A-02,32,7.90
WH-1003,Folding ruler,A-03,16,9.25
WH-1004,"Utility blades, 10 pack",A-04,60,4.00
WH-1005,Canvas tool roll,,18,24.50
WH-1006,Steel square,A-06,25,6.90
WH-1007,Corner clamp,A-07,15,13.00
WH-1008,Drill bit set,A-08,12,17.50
WH-1009,Safety glasses,B-01,72,5.80
WH-1010,Magnetic tray,B-02,11,6.00
WH-1011,Brass padlock,B-03,20,8.40
WH-1012,Hex key set,B-04,ten,12.90
WH-1013,Wire cutters,B-05,13,18.00
WH-1014,Steel caliper,B-06,25,19.75
WH-1015,Wood mallet,B-07,6,14.25
WH-1016,Bench brush,B-08,42,6.70
WH-1017,Box cutter,C-01,27,3.20
WH-1018,Wire brush,C-02,0,4.25
WH-1019,Brass hinges,C-03,24,6.50
WH-1020,Mounting plate,C-04,19,7.00
WH-1021,Door stop,C-05,10,2.70
WH-1022,Steel chain,C-06,20,4.35
WH-1023,Spring latch,C-07,58,3.95
WH-1024,Toggle bolt,C-08,80,1.35
WH-1025,Cable clips,D-01,50,2.40
WH-1026,Hook strip,D-02,40,3.80
WH-1027,Magnetic hooks,D-03,26,9.80
WH-1028,Wall anchors,D-04,120,
WH-1029,Lock washers,D-05,120,0.40
WH-1030,Hex bolts,D-06,250,0.20
WH-1031,Flat washers,D-07,300,0.15
WH-1032,Socket screws,D-08,260,0.35
WH-1033,Picture wire,E-01,26,2.50
WH-1034,Rope clips,E-02,33,4.80
WH-1035,Storage hooks,E-03,18,2.10
WH-1019,Hinge pins,E-04,45,1.80
WH-1037,Steel bracket,E-05,20,4.90
WH-1038,Swivel caster,E-06,16,12.00
WH-1039,Plastic feet,E-07,40,1.00
WH-1040,Anchor chain,E-08,12,9.80
WH-1041,Shipping labels,F-01,150,6.75
WH-1042,Bubble wrap,F-02,10,29.90
WH-1043,Packing tape,F-03,36,4..50
WH-1044,Cardboard tube,F-04,52,1.80
WH-1045,"Mailers, size S",F-05,44,9.00
WH-1046,"Mailers, size M",F-06,30,11.00
WH-1047,Paper filler,F-07,63,5.40
WH-1048,Twine spool,F-08,40,3.50`;

if (typeof module !== 'undefined') module.exports = sampleCSV;
