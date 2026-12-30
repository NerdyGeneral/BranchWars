# U.S. map and markets

[Player guide](4.7.md) · [Field guide](visual-guide/Branch-Wars-4.7-Field-Guide.html#map) · [State rules](4.7.md#compare-state-and-federal-rules)

Select the map in a new **4.7** game to choose a hometown. Type a place, state or two-letter postal code. Try **Portland OR**, **Portland ME**, **Astoria** or **Marfa**. All 50 states are available. Each has four city markets and a small town. The roster includes every state capital. A market always has six districts.

State outlines, place names and approximate locations reflect U.S. geography. The categories here describe how the **game** plays each market. Districts, branch sites, companies, economic regions, population, fees, regulations and legislation are simulated. The Rules layer and Government screen describe the fictional campaign.

## Market directory

| State | Region | Four city markets | Small town |
| --- | --- | --- | --- |
| Alabama (AL) | Lower South | Montgomery · Birmingham · Mobile · Huntsville | Monroeville |
| Alaska (AK) | Pacific | Juneau · Anchorage · Fairbanks · Nome | Sitka |
| Arizona (AZ) | Southwest | Phoenix · Tucson · Flagstaff · Yuma | Bisbee |
| Arkansas (AR) | Lower South | Little Rock · Fayetteville · Fort Smith · Jonesboro | Eureka Springs |
| California (CA) | Pacific | San Francisco · Los Angeles · San Diego · Sacramento | Nevada City |
| Colorado (CO) | Mountain West | Denver · Colorado Springs · Fort Collins · Grand Junction | Telluride |
| Connecticut (CT) | Northeast | Hartford · Bridgeport · New Haven · Stamford | Mystic |
| Delaware (DE) | Southeast | Dover · Wilmington · Newark, DE · Middletown | Rehoboth Beach |
| Florida (FL) | Lower South | Tallahassee · Miami · Orlando · Tampa | Cedar Key |
| Georgia (GA) | Lower South | Atlanta · Savannah · Augusta, GA · Macon | Dahlonega |
| Hawaii (HI) | Pacific | Honolulu · Hilo · Kahului · Lihue | Hanalei |
| Idaho (ID) | Mountain West | Boise · Idaho Falls · Coeur d'Alene · Twin Falls | McCall |
| Illinois (IL) | Great Lakes | Springfield, IL · Chicago · Rockford · Peoria | Galena |
| Indiana (IN) | Great Lakes | Indianapolis · Fort Wayne · South Bend · Evansville | Shipshewana |
| Iowa (IA) | Heartland | Des Moines · Cedar Rapids · Davenport · Sioux City | Decorah |
| Kansas (KS) | Heartland | Topeka · Wichita · Kansas City, KS · Lawrence | Lindsborg |
| Kentucky (KY) | Southeast | Frankfort · Louisville · Lexington · Bowling Green | Bardstown |
| Louisiana (LA) | Lower South | Baton Rouge · New Orleans · Shreveport · Lafayette | St. Francisville |
| Maine (ME) | Northeast | Augusta, ME · Portland, ME · Bangor · Lewiston | Bar Harbor |
| Maryland (MD) | Southeast | Annapolis · Baltimore · Frederick · Rockville | Berlin |
| Massachusetts (MA) | Northeast | Boston · Worcester · Springfield, MA · Cambridge | Provincetown |
| Michigan (MI) | Great Lakes | Lansing · Detroit · Grand Rapids · Ann Arbor | Petoskey |
| Minnesota (MN) | Great Lakes | St. Paul · Minneapolis · Duluth · Rochester | Grand Marais |
| Mississippi (MS) | Lower South | Jackson, MS · Gulfport · Hattiesburg · Tupelo | Natchez |
| Missouri (MO) | Heartland | Jefferson City · St. Louis · Kansas City, MO · Columbia, MO | Hermann |
| Montana (MT) | Mountain West | Helena · Billings · Missoula · Bozeman | Red Lodge |
| Nebraska (NE) | Heartland | Lincoln · Omaha · Grand Island · Kearney | Valentine |
| Nevada (NV) | Southwest | Carson City · Las Vegas · Reno · Elko | Ely |
| New Hampshire (NH) | Northeast | Concord · Manchester · Nashua · Portsmouth | Littleton |
| New Jersey (NJ) | Northeast | Trenton · Newark, NJ · Jersey City · Atlantic City | Cape May |
| New Mexico (NM) | Southwest | Santa Fe · Albuquerque · Las Cruces · Roswell | Taos |
| New York (NY) | Northeast | Albany · New York City · Buffalo · Syracuse | Cooperstown |
| North Carolina (NC) | Southeast | Raleigh · Charlotte · Greensboro · Asheville | Blowing Rock |
| North Dakota (ND) | Heartland | Bismarck · Fargo · Minot · Grand Forks | Medora |
| Ohio (OH) | Great Lakes | Columbus · Cleveland · Cincinnati · Toledo | Yellow Springs |
| Oklahoma (OK) | Southwest | Oklahoma City · Tulsa · Norman · Lawton | Pawhuska |
| Oregon (OR) | Pacific | Salem · Portland, OR · Eugene · Bend | Astoria |
| Pennsylvania (PA) | Northeast | Harrisburg · Philadelphia · Pittsburgh · Allentown | Gettysburg |
| Rhode Island (RI) | Northeast | Providence · Warwick · Cranston · Pawtucket | Watch Hill |
| South Carolina (SC) | Southeast | Columbia, SC · Charleston, SC · Greenville · Myrtle Beach | Beaufort |
| South Dakota (SD) | Heartland | Pierre · Sioux Falls · Rapid City · Aberdeen | Deadwood |
| Tennessee (TN) | Southeast | Nashville · Memphis · Knoxville · Chattanooga | Gatlinburg |
| Texas (TX) | Southwest | Austin · Dallas · Houston · San Antonio | Marfa |
| Utah (UT) | Mountain West | Salt Lake City · Provo · Ogden · St. George | Moab |
| Vermont (VT) | Northeast | Montpelier · Burlington · Rutland · Barre | Stowe |
| Virginia (VA) | Southeast | Richmond · Virginia Beach · Norfolk · Alexandria | Abingdon |
| Washington (WA) | Pacific | Olympia · Seattle · Spokane · Tacoma | Leavenworth |
| West Virginia (WV) | Southeast | Charleston, WV · Huntington · Morgantown · Wheeling | Lewisburg |
| Wisconsin (WI) | Great Lakes | Madison · Milwaukee · Green Bay · Eau Claire | Bayfield |
| Wyoming (WY) | Mountain West | Cheyenne · Casper · Jackson, WY · Laramie | Cody |

## Geography and attribution

- State boundaries come from the U.S. Census Bureau [2017 cartographic boundary files](https://www2.census.gov/geo/tiger/GENZ2017/shp/), via [us-atlas 3.0.1](https://www.npmjs.com/package/us-atlas/v/3.0.1), `states-albers-10m.json`. The ISC copyright and permission notice are in [atlas47.js](../src/atlas47.js) and in the standalone game.
- Place pins use the Census Bureau [2024 national places Gazetteer](https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2024_Gazetteer/2024_Gaz_place_national.zip). San Francisco and Portland, Maine use central city coordinates to bring their markers onto land. Repeated place names include the postal code.
- The projection uses D3’s composite Albers USA at scale 1300, translated to (487.5, 305). The display fits the lower 48 states, Alaska and Hawaii separately. Tiny islands and coastlines are simplified. Leader lines connect the small northeastern state labels to the corresponding outlines. Pins and shapes share a transform. The map, search and player guide work offline.

## Save compatibility

The arrays in [atlas47.js](../src/atlas47.js) preserve a fixed order. Five markets per state and six sites per market give 250 markets and 1,500 district sites. The persistent IDs start at zero. A market ID is `5 × state ID + local index`. A managed site ID is `6 × market ID + district index`. The small town is always market index 4. Sort copies for display. Changing these IDs would move branches, customer accounts, rights and save data between locations.

[Nation](../src/nation47.js) assigns the hometown and up to three other markets in its state to the detailed branch map. [Government](../src/government47.js) keys the 50 sets of local laws by postal code and the federal rules by `US`. [Cash operations](../src/cash-ops47.js) uses the eight region IDs. The campaign stores actual activity and derives geography from the game file.
