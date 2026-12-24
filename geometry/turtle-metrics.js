import { W } from '../core/constants.js?h=cac072f25f71f353';

const TURTLE_SCALE=.4821/(1427.5561/W);

const SHELL_X=199;

const SHELL_Y=304;

const TURTLE_MARGIN=175;

const MOUTH_REACH=(304-35)*TURTLE_SCALE;

const TURTLE_PARTS=[
 {file:'1_Hanta.png',x:200,y:482,kind:'tail'},
 {file:'2_TakaVasen.png',x:99,y:430,kind:'rearLeft'},
 {file:'3_TakaOikea.png',x:302,y:430,kind:'rearRight'},
 {file:'4_EtuVasen.png',x:99,y:183,kind:'frontLeft'},
 {file:'5_EtuOikea.png',x:302,y:183,kind:'frontRight'},
 {file:'6_Paa.png',x:199,y:127,kind:'head'},
 {file:'7_Kilpi.png',x:199,y:304,kind:'shell'}
];

export { TURTLE_SCALE, SHELL_X, SHELL_Y, TURTLE_MARGIN, MOUTH_REACH, TURTLE_PARTS };
