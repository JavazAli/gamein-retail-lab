export const CONFIG = {
 version: 1, unit: 'اعتبار', seed: 1405, demandMultiplier: 1, freightMultiplier: 1, rivalCount: 2, offerCount: 3, rfqCount: 3,
 openingCash: {retail:6000,supplier:3500,supplier2:3500,supplier3:3500,delivery:3000,npcDelivery0:5000,npcDelivery1:5000,rival0:2500,rival1:2500},
 products: {
  yogurt:{name:'ماست',cold:true,essential:true,buy:8,reference:14,volume:1,lifetime:3,sourceCost:6},
  rice:{name:'برنج',cold:false,essential:true,buy:10,reference:16,volume:1,lifetime:12,sourceCost:8},
  detergent:{name:'شوینده',cold:false,essential:false,buy:12,reference:20,volume:2,lifetime:24,sourceCost:10}
 },
 facilities:{
  store:{name:'فروشگاه حضوری / ترکیبی',cost:1200,operating:12,storage:60,cold:0,service:24,slots:6},
  dark:{name:'دارک‌استور',cost:1600,operating:14,storage:80,cold:0,service:32,slots:6},
  dc:{name:'مرکز توزیع (DC)',cost:2000,operating:8,storage:240,cold:0,service:0,slots:0},
  warehouse:{name:'انبار Supplier',cost:0,operating:8,storage:240,cold:90,service:0,slots:0},
  hub:{name:'پایگاه Delivery',cost:700,operating:4,storage:0,cold:0,service:0,slots:0,parking:6}
 },
 modules:{cold:{name:'ماژول سرد',cost:350,operating:2,amount:30},storage:{name:'توسعه انبار',cost:400,operating:0,amount:40},service:{name:'توسعه خدمت',cost:400,operating:0,amount:8},online:{name:'فعال‌سازی آنلاین',cost:350,operating:3,amount:1},parking:{name:'توسعه پارکینگ',cost:250,operating:1,amount:3}},
 vehicles:{
  moto:{name:'موتورسیکلت خشک',cost:180,cold:false,bulk:0,lastmile:20,operating:1,factor:0.9},
  van:{name:'ون کوچک',cost:420,cold:false,bulk:40,lastmile:12,operating:2,factor:1},
  coldvan:{name:'ون یخچالی',cost:600,cold:true,bulk:40,lastmile:12,operating:3,factor:1},
  truck:{name:'کامیون خشک',cost:800,cold:false,bulk:140,lastmile:0,operating:3,factor:1.15},
  coldtruck:{name:'کامیون یخچالی',cost:1000,cold:true,bulk:140,lastmile:0,operating:4,factor:1.15}
 },
 transport:{base:5,distanceRate:0.1,volumeRate:0.1,cold:1.25,localLead:1,intercityLead:2,intercityDistance:180,lastBase:2,lastDistance:0.05,operatorCostRate:0.25},
 demand:{base:{yogurt:10,rice:10,detergent:7},neighborhoodMultipliers:[1.15,1,0.8,1.05,0.85,1.1],onlineShares:[0.35,0.45,0.3,0.5,0.35,0.4],beta:2,outside:0.7,willPay:1.4,slotSales:10,preparation:0.3,holdingPerVolume:0.02},
 npc:{supplierPrices:[{yogurt:8,rice:10,detergent:12},{yogurt:7.8,rice:9.5,detergent:11.5},{yogurt:8.5,rice:10.5,detergent:12.5}],supplierTarget:45,sourceQuota:20,sourceTotal:360,rivalTarget:10,rivalReorder:4,rivalPriceFactor:1.03},
 research:{cost:20,lead:1,valid:2,sample:40,error:0.15},
 scenarios:{normal:{name:'عادی',fare:1,lastmile:1,demand:{},online:1},rain:{name:'باران',fare:1.3,lastmile:0.75,demand:{},online:1},summer:{name:'تابستان',fare:1,lastmile:1,demand:{yogurt:1.2,rice:0.95},online:1},nowruz:{name:'نوروز',fare:1,lastmile:1,demand:{detergent:1.3},online:1},closure:{name:'اختلال مسیر بین دو شهر',fare:1,lastmile:1,demand:{},online:1,closed:true},internet:{name:'قطع اینترنت',fare:1,lastmile:1,demand:{},online:0.3}}
};
export const CITY_NAMES=['نارنج‌آباد','آفتاب‌شهر'];
export const NEIGHBORHOODS=['بهارنارنج','چهارسوق','باغچه','سپیدار','آفتابک','کاروان'];
