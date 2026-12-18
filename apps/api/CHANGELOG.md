# Changelog

## [0.25.0](https://github.com/Juargo/mirach/compare/api-v0.24.0...api-v0.25.0) (2026-12-18)


### Features

* **api:** encrypted backup and tested restore ([#153](https://github.com/Juargo/mirach/issues/153)) ([#402](https://github.com/Juargo/mirach/issues/402)) ([fa6f2a5](https://github.com/Juargo/mirach/commit/fa6f2a5de163d974c8cfef9b44897b1b5c61a3a6))

## [0.24.0](https://github.com/Juargo/mirach/compare/api-v0.23.0...api-v0.24.0) (2026-12-16)


### Features

* **api:** KPI views and 13-month retention of product events ([#389](https://github.com/Juargo/mirach/issues/389)) ([#397](https://github.com/Juargo/mirach/issues/397)) ([f149eec](https://github.com/Juargo/mirach/commit/f149eecf9bf64907fc4de40b707363d17f8175fb))

## [0.23.0](https://github.com/Juargo/mirach/compare/api-v0.22.0...api-v0.23.0) (2026-12-16)


### Features

* app product events (ADR-011 §2, [#389](https://github.com/Juargo/mirach/issues/389) stage 2) ([#395](https://github.com/Juargo/mirach/issues/395)) ([0287a1b](https://github.com/Juargo/mirach/commit/0287a1b0901002f78f6018e818c993784238ddf9))

## [0.22.0](https://github.com/Juargo/mirach/compare/api-v0.21.0...api-v0.22.0) (2026-12-15)


### Features

* **api:** emit account, consent, profile and deletion events ([6103a5a](https://github.com/Juargo/mirach/commit/6103a5af26226c3838967cb279be75432acf9c2c))
* **api:** emit import preview, commit and failure events ([212c69f](https://github.com/Juargo/mirach/commit/212c69fbbde3b30ffe7ac4d283e988c9330424e6))
* **api:** server product event emitter and widened event list ([174f347](https://github.com/Juargo/mirach/commit/174f347e175f8f1ab06c4158443f443b101b8e34))
* **api:** server product events (ADR-011 §2, [#389](https://github.com/Juargo/mirach/issues/389) stage 1) ([6a96d8b](https://github.com/Juargo/mirach/commit/6a96d8b56714da545fba6983663d25b95a5131f5))


### Bug Fixes

* **api:** keep the event user FK restrictive in the Prisma schema ([44feff3](https://github.com/Juargo/mirach/commit/44feff370b1463f2ce9fd609ae33af062ff801cc))


### Documentation

* **adr:** record how server product events are emitted ([13bb6d5](https://github.com/Juargo/mirach/commit/13bb6d593faf69ed09a349515179c3009fd502b9))

## [0.21.0](https://github.com/Juargo/mirach/compare/api-v0.20.0...api-v0.21.0) (2026-12-15)


### Features

* **api:** product event table deleted with the account ([#388](https://github.com/Juargo/mirach/issues/388)) ([a9a714c](https://github.com/Juargo/mirach/commit/a9a714cd2c97f18faf131aaf41c03e3a55df4524))
* **api:** product events endpoint ([#388](https://github.com/Juargo/mirach/issues/388)) ([7e7d8ef](https://github.com/Juargo/mirach/commit/7e7d8ef1acc746378383b4a6674ca56389cd538c))
* product events and «¿te sirvió?» on the summary ([#388](https://github.com/Juargo/mirach/issues/388)) ([6cc4518](https://github.com/Juargo/mirach/commit/6cc45188d5479c6aecda77308608737f73821d6e))

## [0.20.0](https://github.com/Juargo/mirach/compare/api-v0.19.0...api-v0.20.0) (2026-12-15)


### Features

* **api:** align the category icon allowlist with CLA-11 ([35e8988](https://github.com/Juargo/mirach/commit/35e8988bae6157b3533f9e30cb2ec736f00d823c))
* **api:** align the category icon allowlist with CLA-11 ([782b5c8](https://github.com/Juargo/mirach/commit/782b5c877bc2ccfbfe4abd23cdcf41b72922a2fe)), closes [#159](https://github.com/Juargo/mirach/issues/159)
* **api:** cap PDF ingestion at 50 pages and 10 seconds of reading ([f05f858](https://github.com/Juargo/mirach/commit/f05f8581e5944bfd2c2f1cc2b8b152451dd618cc)), closes [#148](https://github.com/Juargo/mirach/issues/148)
* **api:** cap PDF ingestion at 50 pages and 10 seconds of reading ([#148](https://github.com/Juargo/mirach/issues/148)) ([9c03fd6](https://github.com/Juargo/mirach/commit/9c03fd648c46dbc464b040632c7d2ec480f40c56))
* **api:** import detail with GET /api/ingestas/{id} (IMP-09, IMP-22) ([0deb993](https://github.com/Juargo/mirach/commit/0deb993fc72063e62e40f116469ffd59ab19a8eb))
* **api:** import detail with GET /api/ingestas/{id} (IMP-09, IMP-22) ([12143bf](https://github.com/Juargo/mirach/commit/12143bf5eb085c8dcf903501875ebcd8f295a5a8)), closes [#143](https://github.com/Juargo/mirach/issues/143)
* **api:** own-account transfers and refunds (rules 4 and 5) ([3b4041a](https://github.com/Juargo/mirach/commit/3b4041af306da8026ad35ad16276bd488acc06fc))
* **api:** reject credit card statements without storing anything (IMP-02) ([a779ab9](https://github.com/Juargo/mirach/commit/a779ab96ce4cb3b363cc8760a35487153923501a))
* **api:** reject credit card statements without storing anything (IMP-02) ([82763be](https://github.com/Juargo/mirach/commit/82763bea7af9439d2f4ce69c8105a6c5e9424119))
* **api:** sign out on every device with DELETE /api/sesiones (AUTH-06) ([36677d2](https://github.com/Juargo/mirach/commit/36677d2068bede7a01e296b6d3cc3135927c1e41))
* **api:** sign out on every device with DELETE /api/sesiones (AUTH-06) ([7858780](https://github.com/Juargo/mirach/commit/78587808b6d7d8bad49ff7ff03f7a7b1d6fb7e4b)), closes [#146](https://github.com/Juargo/mirach/issues/146)
* **api:** sliding 30-day session with a 180-day cap (ADR-006) ([09d3407](https://github.com/Juargo/mirach/commit/09d3407e44086ea303fdca9e587b0df679f04e73))
* **api:** sliding 30-day session with a 180-day cap (ADR-006) ([323b3d2](https://github.com/Juargo/mirach/commit/323b3d2d02c5d797f05424c79b1163654f6e48a7)), closes [#147](https://github.com/Juargo/mirach/issues/147)
* **api:** subtract refunds from their spending category (rule 5) ([add826b](https://github.com/Juargo/mirach/commit/add826bdb6fc7ce7a08935c402326b14de41eb50))
* **api:** suggest, confirm and discard own-account transfers (rule 4) ([4258d68](https://github.com/Juargo/mirach/commit/4258d68fa0ccb75e29f4ff9eb4ce47c3fe295c85))


### Bug Fixes

* **api:** leave own transfers out of the month reading count ([2b157b9](https://github.com/Juargo/mirach/commit/2b157b9607046a793e58c9357e30131fa362996e))

## [0.19.0](https://github.com/Juargo/mirach/compare/api-v0.18.0...api-v0.19.0) (2026-12-11)


### Features

* **api:** add a code to each 400 of POST /api/movimientos ([d6c0394](https://github.com/Juargo/mirach/commit/d6c03947eede5328e6e6048433876669ea643d6e))

## [0.18.0](https://github.com/Juargo/mirach/compare/api-v0.17.0...api-v0.18.0) (2026-12-11)


### Features

* **api:** backfill the sobregiro flag on stored movements ([0757866](https://github.com/Juargo/mirach/commit/07578664208f1238ed2a9dee7f03f6a1de668a53)), refs [#142](https://github.com/Juargo/mirach/issues/142)
* **api:** leave overdraft credits out of every total ([60b640d](https://github.com/Juargo/mirach/commit/60b640d3de8efe753ecbd04853211241b4acc6a1)), refs [#142](https://github.com/Juargo/mirach/issues/142)
* **api:** leave overdraft credits out of the calculation (rule 15) ([1ccccbf](https://github.com/Juargo/mirach/commit/1ccccbfb18544f5212dec3b188ef05afdb96216a))
* **api:** list the date and amount of each overdraft the backfill marks ([edb5baa](https://github.com/Juargo/mirach/commit/edb5baa5b40ef9e90388b4131c015a1772fbf113))
* **api:** list the date and amount of each overdraft the backfill marks ([1524079](https://github.com/Juargo/mirach/commit/1524079ffad3ca65f8f2ffe2ac012d55a2fb0056)), refs [#142](https://github.com/Juargo/mirach/issues/142)
* **api:** mark overdraft credits when an import is persisted ([0134afd](https://github.com/Juargo/mirach/commit/0134afdc2bef12917e02b2e0e95c647ed9cbc66c)), refs [#142](https://github.com/Juargo/mirach/issues/142)

## [0.17.0](https://github.com/Juargo/mirach/compare/api-v0.16.1...api-v0.17.0) (2026-12-11)


### Features

* **api:** export every movement as a CSV file (PRI-04) ([8d33082](https://github.com/Juargo/mirach/commit/8d330821720681acfea5f31a9902a2543e267345)), closes [#327](https://github.com/Juargo/mirach/issues/327)
* **api:** leave ignored movements out of every total (MOV-04) ([f0c8747](https://github.com/Juargo/mirach/commit/f0c874720925c752a0206fdf253c6313bfa666f2)), closes [#158](https://github.com/Juargo/mirach/issues/158)
* **api:** mark and unmark a movement as ignored (MOV-04) ([0bad7df](https://github.com/Juargo/mirach/commit/0bad7df87de6a6249a073343a121f85916889894)), closes [#158](https://github.com/Juargo/mirach/issues/158)

## [0.16.1](https://github.com/Juargo/mirach/compare/api-v0.16.0...api-v0.16.1) (2026-12-09)


### Bug Fixes

* **api:** keep the origin's declared income when the merge destination has none ([3522b80](https://github.com/Juargo/mirach/commit/3522b804e6683a0405e87d915bd6c5e4b9416792))
* **api:** keep the origin's declared income when the merge destination has none ([0e4fbe2](https://github.com/Juargo/mirach/commit/0e4fbe27f9cadd166b81505f3d746a4eec41765b)), closes [#338](https://github.com/Juargo/mirach/issues/338)


### Documentation

* **api:** describe the declared income exception of the merge endpoint ([22f8061](https://github.com/Juargo/mirach/commit/22f8061735cb966ee463792e659389aba1730886)), closes [#338](https://github.com/Juargo/mirach/issues/338)

## [0.16.0](https://github.com/Juargo/mirach/compare/api-v0.15.0...api-v0.16.0) (2026-12-08)


### Features

* **api:** month reading endpoint for the home screen ([93a9c45](https://github.com/Juargo/mirach/commit/93a9c4525a2727d322e40ab0b576ea4eef27d387))
* **api:** month reading endpoint for the home screen ([877202b](https://github.com/Juargo/mirach/commit/877202bc88a0cb8e971a7f1a29bebff39a3e1f05)), closes [#326](https://github.com/Juargo/mirach/issues/326)
* **api:** read Itaú PDF statements ([0ec1612](https://github.com/Juargo/mirach/commit/0ec1612f9b6c9c2d45f5a47fea4a64e0c9a6ee1d))
* **api:** read Itaú PDF statements ([1443ddd](https://github.com/Juargo/mirach/commit/1443ddd47e6fc2fa44dc30a25e6a95739548a9f6))


### Bug Fixes

* **api:** leave response schemas open in the contract ([4a2a3ab](https://github.com/Juargo/mirach/commit/4a2a3ab423cc5df99159aa4f5353180582b337b3))
* **api:** leave response schemas open in the contract ([8fa08ab](https://github.com/Juargo/mirach/commit/8fa08ab9fae14353cadf6d5079fd2c31075efce0)), closes [#238](https://github.com/Juargo/mirach/issues/238)

## [0.15.0](https://github.com/Juargo/mirach/compare/api-v0.14.0...api-v0.15.0) (2026-12-03)


### Features

* **api:** add GET /api/plan ([f77e393](https://github.com/Juargo/mirach/commit/f77e393692a3c80582eac3054dd217700f6f5108))
* **api:** add GET /api/plan ([2a01490](https://github.com/Juargo/mirach/commit/2a0149082b13695f79547bf065b63057b1389370))
* **api:** add the effective plan rule to the domain ([f53bfde](https://github.com/Juargo/mirach/commit/f53bfde7569d7f06c02ce928cada9565fd009432))
* **api:** add the effective plan rule to the domain ([1df030f](https://github.com/Juargo/mirach/commit/1df030f85c849f30d8edbfd12c35b77e8bc8bf1e))
* **api:** add the RevenueCat webhook ([c12ffc1](https://github.com/Juargo/mirach/commit/c12ffc19bc99d395548b87aec510db11e6bf32a4))
* **api:** add the RevenueCat webhook ([05751ef](https://github.com/Juargo/mirach/commit/05751efc411ff84aaa8eadc43a5c17792410c17b))
* **api:** add the script that grants lifetime Plus to the testers ([a27560c](https://github.com/Juargo/mirach/commit/a27560c544da6aebf43086c182d9b8a26cffb0d8))
* **api:** add the script that grants lifetime Plus to the testers ([c7898a1](https://github.com/Juargo/mirach/commit/c7898a1c725d64fe172f05e74bcc19b745f4e879))
* **api:** apply store events of an absorbed account to the surviving one ([2ac9976](https://github.com/Juargo/mirach/commit/2ac997681b65d419e2e7cb7e43dbfa857cde4126))
* **api:** apply store events of an absorbed account to the surviving one ([31b62b5](https://github.com/Juargo/mirach/commit/31b62b5a3b96b20657fe69f97ce0b6c87bf72fa0))
* **api:** apply store events to Plus entitlements once and in order ([a499ddd](https://github.com/Juargo/mirach/commit/a499dddb46c4c82f02d81798ec0421fe4e156438))
* **api:** apply store events to Plus entitlements once and in order ([3a523a7](https://github.com/Juargo/mirach/commit/3a523a7522860f1efabd7da0090b75a9a538d2ad))
* **api:** count the Fundador seats and expose them in GET /api/plan ([064b7b0](https://github.com/Juargo/mirach/commit/064b7b0b0551cd0af98c915546a363a1c652d00a))
* **api:** count the Fundador seats and expose them in GET /api/plan ([497aac5](https://github.com/Juargo/mirach/commit/497aac5fab0b8a0c84ef395f48b4c8087b7519e3))
* **api:** derive the Plus trial from the account and the billing start date ([a0c1f0f](https://github.com/Juargo/mirach/commit/a0c1f0f0c608bb5d9f538291503ff0d968eae6d6))
* **api:** derive the Plus trial from the account and the billing start date ([bb203d2](https://github.com/Juargo/mirach/commit/bb203d2585a7c140685e750065cead92b0ec2759))
* **api:** gate categories, patterns and the custom profile behind Plus ([b48306d](https://github.com/Juargo/mirach/commit/b48306d2c2a6847b0c0286d4abd269482040c858))
* **api:** gate categories, patterns and the custom profile behind Plus ([36db62d](https://github.com/Juargo/mirach/commit/36db62df61a1818c94f2d8451895cb15a750d2e9))
* **api:** limit the free plan to a window of visible months ([c4e8bb7](https://github.com/Juargo/mirach/commit/c4e8bb7b843f14a47c95232b2a4f053270deb29e))
* **api:** limit the free plan to a window of visible months ([a21140f](https://github.com/Juargo/mirach/commit/a21140f9cd5fe1a366f63202e47fcba2bb722831))
* **api:** limit the free plan to its first banks on import ([7e22336](https://github.com/Juargo/mirach/commit/7e22336045a3879b63bf1dc3a6399f3da7cea391))
* **api:** limit the free plan to its first banks on import ([f003944](https://github.com/Juargo/mirach/commit/f003944a207249d4f0bbbe49944fcb35479c44dd))
* **api:** reconcile expiring subscriptions with RevenueCat once a day ([434059d](https://github.com/Juargo/mirach/commit/434059d42a410e6bc493c5c70e41518e69694540))
* **api:** reconcile expiring subscriptions with RevenueCat once a day ([7cd9d93](https://github.com/Juargo/mirach/commit/7cd9d933ed7de2db631c0fd9c24893d063af9f8d))
* **api:** report the banks of the free plan in GET /api/plan ([cfe0b81](https://github.com/Juargo/mirach/commit/cfe0b8114b6fc5b906fa993cca4f4be8c62a2ab6))
* **api:** store subscriptions and Plus grants ([fc20582](https://github.com/Juargo/mirach/commit/fc205828bcd7a0a464cd9706d15efe3bcbb5b7df))
* **api:** store subscriptions and Plus grants ([ca8aa88](https://github.com/Juargo/mirach/commit/ca8aa885596ccc5163633e5266138c9376822efd))
* **api:** translate RevenueCat events into Plus entitlement changes ([ad51440](https://github.com/Juargo/mirach/commit/ad51440a1109853179bef1cd4e63520d98df1197))
* **api:** translate RevenueCat events into Plus entitlement changes ([5747600](https://github.com/Juargo/mirach/commit/5747600810ee029328eff8425657b3bab5846417))
* explain the bank limit of the free plan before a statement is chosen ([b109329](https://github.com/Juargo/mirach/commit/b1093290cfc66a10b007035b459180daf40919e3))
* **perfil:** replace the 60/20/20 and 70/15/15 profiles with 65/20/15 and 90/5/5 ([c88904a](https://github.com/Juargo/mirach/commit/c88904a0ec7063d6dab71e6327fb463d55b09715))
* **perfil:** replace the 60/20/20 and 70/15/15 profiles with 65/20/15 and 90/5/5 ([a324009](https://github.com/Juargo/mirach/commit/a324009f539cf013eafd08f4edbc2d931c9a0f8b))


### Bug Fixes

* **api:** keep the stored product when the daily reconciliation writes a subscription ([3dfb486](https://github.com/Juargo/mirach/commit/3dfb486d868a0bd458018f6beca61a4ad08dfa19))
* **api:** lock absorbed and named accounts in one ordered pass ([38c9c3f](https://github.com/Juargo/mirach/commit/38c9c3f075d42803ee1a475803bdb2cd5fca0880))
* **api:** lock the user row first when deleting an account and reject out-of-range event dates ([dc1883b](https://github.com/Juargo/mirach/commit/dc1883b1d72b7419b7410f65ef4c2402157cb6a9))
* **api:** read right-aligned amounts in Santander PDF statements ([07ad7df](https://github.com/Juargo/mirach/commit/07ad7dfeee72e023557ab5a81353dc6feee06a7f))
* **api:** read right-aligned amounts in Santander PDF statements ([2108922](https://github.com/Juargo/mirach/commit/21089229b897c95c1702132e3846387eb8d87993))
* **api:** return a Result from Extension instead of throwing ([329223e](https://github.com/Juargo/mirach/commit/329223ede42da3afd619c570a894fd5ae4134075))
* **api:** return a Result from Extension instead of throwing ([1e7c3ec](https://github.com/Juargo/mirach/commit/1e7c3ecc5123608dd76076978a574a0ab418f3fc))
* **api:** scope the transaction reads of an ingesta to its owner ([a22504d](https://github.com/Juargo/mirach/commit/a22504d46ad0fc5eab88c2c9ad057da1f17b4682))
* **api:** scope the transaction reads of an ingesta to its owner ([7d502e1](https://github.com/Juargo/mirach/commit/7d502e1978b66f2936cc1248faa61e99eda2a601))
* **api:** send baseline security headers on every response ([f85778c](https://github.com/Juargo/mirach/commit/f85778c9f877d649e32b1a49f4e45d2a8b8f63ef))
* **api:** send baseline security headers on every response ([fe4117d](https://github.com/Juargo/mirach/commit/fe4117dbdeac7ad2fe37d9e73d1f5833bf47c9ca))
* **api:** serialize the bank limit per user and count incomes in the month they are read ([23dc259](https://github.com/Juargo/mirach/commit/23dc25983114dc7ce791f9a015ac65a01550eb97))


### Documentation

* **api:** condense the categorization note in CLAUDE.md ([81e46c0](https://github.com/Juargo/mirach/commit/81e46c09e9e52cd51895beb0d7c63177d73da614))
* **api:** condense the categorization note in CLAUDE.md ([bfe4ead](https://github.com/Juargo/mirach/commit/bfe4ead662f963ce6033f6a91185be1ad53ad4c2))

## [0.14.0](https://github.com/Juargo/mirach/compare/api-v0.13.0...api-v0.14.0) (2026-11-20)


### Features

* **api:** add anonymous accounts and later linking to Apple or Google ([1a4d2fa](https://github.com/Juargo/mirach/commit/1a4d2fa330947c23927d7545f056534759b4dbb4))
* **api:** add anonymous accounts and later linking to Apple or Google ([4f425ae](https://github.com/Juargo/mirach/commit/4f425ae5b3df809a90ef859fd4b85fa47506d7fb))
* **api:** add the classification summary to the upload preview ([93edc25](https://github.com/Juargo/mirach/commit/93edc25fe48370f682a33eacbfc992dc7a9eb31c))
* **api:** add the classification summary to the upload preview ([8ea2d25](https://github.com/Juargo/mirach/commit/8ea2d25b524cb286def513d1ad24829998b0b7e8))
* **api:** merge an anonymous account into the session user's account ([8d2294f](https://github.com/Juargo/mirach/commit/8d2294ff42aac1e382f5b88b24fdab4ec4474835))
* **api:** merge an anonymous account into the session user's account ([783edb6](https://github.com/Juargo/mirach/commit/783edb602350cf8d060f1ba3c629e32b531d587d))


### Bug Fixes

* **api:** keep the link result when revoking the anonymous session fails ([04974f1](https://github.com/Juargo/mirach/commit/04974f1837d74a09f72360c13fb614818eb749ab))

## [0.13.0](https://github.com/Juargo/mirach/compare/api-v0.12.0...api-v0.13.0) (2026-11-08)


### ⚠ BREAKING CHANGES

* **api:** remove the one-step POST /api/ingestas endpoint

### Features

* **api:** a manual classification is never moved by a pattern (CLA-16) ([d29ccfe](https://github.com/Juargo/mirach/commit/d29ccfec9f57de298abd38f6fa1dc018825359b5))
* **api:** a manual reclassification is never moved by a pattern (CLA-16) ([d08347f](https://github.com/Juargo/mirach/commit/d08347f2cda1952ddcbf6c88f9257ce847b49d32))
* **api:** add budget profile domain and goal-based traffic-light bands ([2635535](https://github.com/Juargo/mirach/commit/2635535220e7a61748d2e981eb2603b4e6c9b428)), closes [#110](https://github.com/Juargo/mirach/issues/110)
* **api:** add consent endpoints and require statement consent to import ([d47d633](https://github.com/Juargo/mirach/commit/d47d633249615802bd9b284217343d253b0d9508)), closes [#112](https://github.com/Juargo/mirach/issues/112)
* **api:** add GET/PUT /api/perfil/presupuesto ([47f37ca](https://github.com/Juargo/mirach/commit/47f37cacd669ded8d76ac5553fa2f1392c5adfb8)), closes [#110](https://github.com/Juargo/mirach/issues/110)
* **api:** add rule 9 block states, month state and Gustos label ([5132a8f](https://github.com/Juargo/mirach/commit/5132a8facc9285c66567733df02f83a0d1dbd997))
* **api:** add rule 9 block states, month state and Gustos label ([c23ba82](https://github.com/Juargo/mirach/commit/c23ba82bddb3dc30f56a8c2669910db156b0498f))
* **api:** add stable codes for scanned PDFs and unknown banks ([1097dd0](https://github.com/Juargo/mirach/commit/1097dd0c0ffe97db1db70c011e680b3335d80849))
* **api:** add stable codes for scanned PDFs and unknown banks ([824bc8d](https://github.com/Juargo/mirach/commit/824bc8d6d64f47a0b8280bfe156b1c84b77a24e8)), closes [#115](https://github.com/Juargo/mirach/issues/115)
* **api:** add versioned consent model and repository ([7c25a04](https://github.com/Juargo/mirach/commit/7c25a04d495511d4c0318f8e60935cb2d5c4cfe3)), closes [#112](https://github.com/Juargo/mirach/issues/112)
* **api:** budget profile and summary goals from the profile ([3a7d066](https://github.com/Juargo/mirach/commit/3a7d06620ca697efc4eba2ca92b423a7993d6847))
* **api:** expose the cut-off day and declared income in the budget profile ([2b6bad6](https://github.com/Juargo/mirach/commit/2b6bad69956b476753fa14696409744eefbc2a68))
* **api:** financial month cut-off day and declared income ([9e4f365](https://github.com/Juargo/mirach/commit/9e4f365e128795890ae97faefeb5418e8c22aa04))
* **api:** longest pattern wins, then the oldest (CLA-12) ([3b0e610](https://github.com/Juargo/mirach/commit/3b0e6109e187cc3a95d3c433a106e8564b751b96))
* **api:** mark categories chosen in the review or a manual movement (CLA-16) ([80a1295](https://github.com/Juargo/mirach/commit/80a12959d56e3f1443327a83fb47ec37818e537c))
* **api:** match patterns ignoring accents (CLA-14) ([53e74e3](https://github.com/Juargo/mirach/commit/53e74e3d29c1e3afffa6b234c4b76dc4f6632d98))
* **api:** match patterns ignoring accents and prefer the longest (CLA-14, CLA-12) ([f87850c](https://github.com/Juargo/mirach/commit/f87850cde9d799d476aa6c5e42dc714e7917bd79))
* **api:** model the financial month in the domain ([563ba6f](https://github.com/Juargo/mirach/commit/563ba6f7d5c5deccdd7db8921e35663de1384d02))
* **api:** persist the cut-off day and declared income ([9db0d59](https://github.com/Juargo/mirach/commit/9db0d597f4e6729e37eafcd5f7d37c84dec2b526))
* **api:** preview the movements a pattern would move ([24d191d](https://github.com/Juargo/mirach/commit/24d191ddd95325ca8441061343ab2faf470ba7a1))
* **api:** preview, save-and-move and apply-to-similar endpoints ([8472ef9](https://github.com/Juargo/mirach/commit/8472ef9dd0bd71faa236cc4d6a2b9ad9610fb30e))
* **api:** put cabify in Transporte under Gustos by default ([36186a3](https://github.com/Juargo/mirach/commit/36186a31e1964b6147e3bc2eaddaa773f9d2d909))
* **api:** put uber in Transporte under Gustos by default ([309791e](https://github.com/Juargo/mirach/commit/309791ead8c673fee9ccde874a1958ed5c2f16e5))
* **api:** read summary goals from the user's budget profile ([235c3cb](https://github.com/Juargo/mirach/commit/235c3cb6812ecafef6793f764adfc52d5faad27d)), closes [#110](https://github.com/Juargo/mirach/issues/110)
* **api:** reject patterns on the internal Desconocido category (CLA-18) ([ddd6126](https://github.com/Juargo/mirach/commit/ddd61264003fe69092b4d09862a176a38766cd9b))
* **api:** reject patterns on the internal Desconocido category (CLA-18) ([08bbe72](https://github.com/Juargo/mirach/commit/08bbe72f2942c26499509549544f5265a00be4c0))
* **api:** remote config with minimum app version per platform ([94087d4](https://github.com/Juargo/mirach/commit/94087d4f234a6e1d51e2ceaca7ca37912375bac1))
* **api:** remote config with minimum app version per platform ([8a93955](https://github.com/Juargo/mirach/commit/8a9395546cef064f00de31f9cce4cd18583a6f6b))
* **api:** remove the one-step POST /api/ingestas endpoint ([d174ab4](https://github.com/Juargo/mirach/commit/d174ab441ad993d67e42b16e926861aa04488ca8)), closes [#115](https://github.com/Juargo/mirach/issues/115)
* **api:** resolve every monthly read by the financial month ([965a5e1](https://github.com/Juargo/mirach/commit/965a5e106630595e91acb620d92628efb129f07a))
* **api:** save a pattern and move this month's movements at once ([ae57da2](https://github.com/Juargo/mirach/commit/ae57da2bc1309f865e814fc6042b9ea533f7ce4e))
* **api:** store accepted terms at signup behind CONSENTS_REQUIRED ([e75f61a](https://github.com/Juargo/mirach/commit/e75f61a28e7941c7ee53f1b746d2c65cccaba873)), closes [#112](https://github.com/Juargo/mirach/issues/112)
* **api:** suggest a pattern text and find coinciding movements ([3970e78](https://github.com/Juargo/mirach/commit/3970e78f7ffcdbd6dc2191f54310dc124d2197d4))
* **api:** suggest a pattern while reclassifying and apply it to similar ([f91f070](https://github.com/Juargo/mirach/commit/f91f070ed33e6ed2214405550c6af4fb171e5224))
* **api:** suggest pattern texts and find coinciding movements ([7846b1f](https://github.com/Juargo/mirach/commit/7846b1f208a3694cf92883b28f07d6789b679a73))
* **api:** template categories and patterns measured on a real statement ([cb7675a](https://github.com/Juargo/mirach/commit/cb7675a81f709b03b38fa18104cd46bbb10581f3))
* **api:** template categories and patterns measured on a real statement ([25d63ee](https://github.com/Juargo/mirach/commit/25d63ee47f679c834dbca28db20e916f2fa6e2ca))
* **api:** use the declared income as the base of the percentages ([c6031be](https://github.com/Juargo/mirach/commit/c6031be7ca2577e52c16a1ce7c7e09469794c470))
* **api:** versioned consents and terms at signup ([cb7e377](https://github.com/Juargo/mirach/commit/cb7e37780939e91c478feaae15de6268b1451424))
* **apps:** regenerate clients for the budget profile contract ([61ea865](https://github.com/Juargo/mirach/commit/61ea865eb3cf7529f62c45b18d15afe16f7e2dc1)), closes [#110](https://github.com/Juargo/mirach/issues/110)
* **apps:** regenerate clients for the financial month contract ([fefa29e](https://github.com/Juargo/mirach/commit/fefa29ed29990cee45b77b25fbd1d891280c3f1d))


### Bug Fixes

* **api:** answer 400 to malformed JSON and 503 when token checks cannot run ([4dc23c2](https://github.com/Juargo/mirach/commit/4dc23c2385decdd9cfebd38c10c67b7c051a4d2c))
* **api:** answer 400 to malformed JSON and 503 when token checks cannot run ([3624733](https://github.com/Juargo/mirach/commit/36247330ba8a422f6b4c64ae4090a7f7ed0421be)), closes [#115](https://github.com/Juargo/mirach/issues/115)
* **api:** count identical same-day movements instead of collapsing them ([87a8766](https://github.com/Juargo/mirach/commit/87a87665cccf0802a8ac4f188020058c2b2bde90))
* **api:** count identical same-day movements instead of collapsing them ([1faf43a](https://github.com/Juargo/mirach/commit/1faf43a9857d341bc1d42df0eb82f049b09bc569))
* **api:** enable RLS on every public table ([4461004](https://github.com/Juargo/mirach/commit/446100406bd7f77c36c4678beaa0e7c8299b2e59))
* **api:** enable RLS on every public table ([c7fae2a](https://github.com/Juargo/mirach/commit/c7fae2a2a495dadebb1bc2075a85fcdfce166980))
* **api:** ignore the BCI period range when it wraps onto two lines ([6bcd552](https://github.com/Juargo/mirach/commit/6bcd552cb729532fae3f163ac8eab1cab127d4a7))
* **api:** ignore the BCI period range when it wraps onto two lines ([406f318](https://github.com/Juargo/mirach/commit/406f318786d75c7cf19bcd569fd91260c4169541))
* **api:** keep a malformed consent version from rejecting Apple logins ([212e6f7](https://github.com/Juargo/mirach/commit/212e6f767385b586c4cc3969b6a6f461213e77b2)), closes [#112](https://github.com/Juargo/mirach/issues/112)
* **api:** keep a month without movements free of a verdict ([d0f8e38](https://github.com/Juargo/mirach/commit/d0f8e38a4443975958bbb22a09bade3f97c98f43))
* **api:** report rejected PDF movements with their real row and reason ([8badafd](https://github.com/Juargo/mirach/commit/8badafd55d9f9c8f533884c3f5e725b2897861dc))
* **api:** report rejected PDF movements with their real row and reason ([de4b03d](https://github.com/Juargo/mirach/commit/de4b03dde7801e75b054018b7fb5f0ea2ac12b65))
* **api:** restore typescript 6 specifier reverted by release 0.12.0 ([5d9194e](https://github.com/Juargo/mirach/commit/5d9194e6761e00d583ec44ab4608ab7c91125d19))
* **api:** restore typescript 6 specifier reverted by release 0.12.0 ([8e0a1dc](https://github.com/Juargo/mirach/commit/8e0a1dc2a1da1bc9488fdb927bed654d2874499b))
* **deps:** patch body-parser and multer advisories after quarantine ([d0baf33](https://github.com/Juargo/mirach/commit/d0baf330dc386efe1975a8a748b708c7d6a533c3))
* **deps:** patch body-parser and multer advisories after quarantine ([e8c5cde](https://github.com/Juargo/mirach/commit/e8c5cdef88e55154df6ae869191feb722e6e871f)), closes [#127](https://github.com/Juargo/mirach/issues/127)
* **deps:** patch high advisories in zod, vite and undici ([1f20ec1](https://github.com/Juargo/mirach/commit/1f20ec1c49c3b8504694ef7fdf324c674ada00ad))
* **deps:** patch high advisories in zod, vite and undici ([a61133a](https://github.com/Juargo/mirach/commit/a61133a307913fcc09208f397f1aa677a946dda3))


### Documentation

* align requirements, ADRs and CLAUDE.md with the product decisions of 2026-10-25 ([1ab4cdf](https://github.com/Juargo/mirach/commit/1ab4cdf0688a4a454389989e58d94db86e1de747))
* **claude:** trim derivable content and move API-only commands to apps/api ([841514b](https://github.com/Juargo/mirach/commit/841514bcd5c95d7f298e258a0c37d2133e484519))
* restore dropped API categorization notes and fix review findings ([3d820ac](https://github.com/Juargo/mirach/commit/3d820acbd90ac7ea4d35e6f808ec58746c34d0fa))

## [0.12.0](https://github.com/Juargo/mirach/compare/api-v0.11.0...api-v0.12.0) (2026-10-24)


### Features

* **api:** add a script to create the App Review user ([5f5f008](https://github.com/Juargo/mirach/commit/5f5f008f8d2972eae41f07fd13ad1ea85b5622db))
* **api:** allow password login only for the review account ([35934be](https://github.com/Juargo/mirach/commit/35934be22c8358c5408ac933f34b8a40f549211a))
* **api:** App Review account with allowlisted password login ([e853ab5](https://github.com/Juargo/mirach/commit/e853ab559b6f47fa3fa74c1511cc9e1adbb052d4))
* **ios:** App Store privacy manifest, export compliance and app icon ([25c3953](https://github.com/Juargo/mirach/commit/25c395377b43bcc20b55433ef049c62ff2cca18c))


### Bug Fixes

* **api:** keep the API up when the review email fails domain validation ([4bce1e8](https://github.com/Juargo/mirach/commit/4bce1e847e26a3346f980b2a01caf8ee609957df))
* **api:** let the CI test users log in under the review allowlist ([6c416bc](https://github.com/Juargo/mirach/commit/6c416bc7de2e3279f01412fadc773fb3f20a3638))


### Documentation

* **adr:** record the architecture decisions of Mirach v1 ([739a562](https://github.com/Juargo/mirach/commit/739a562e0e6dba39f5443ad0f2f9ffc6ca94c9c4))
* **adr:** record the architecture decisions of Mirach v1 ([6369237](https://github.com/Juargo/mirach/commit/63692370e0a654353c14460f438f8d85b05cf1ec))
* **api:** describe detail groups as ordered by subtotal ([b2d5a2c](https://github.com/Juargo/mirach/commit/b2d5a2c0ebda33f1498447480e55972b099a7b2c))
* **api:** describe detail groups as ordered by subtotal ([88399d3](https://github.com/Juargo/mirach/commit/88399d3c1412d02a40dc2d47b77a5a0837a9eb14))
* mark Apple token revocation as live and fix the runbook bundle ID ([107e2cd](https://github.com/Juargo/mirach/commit/107e2cd0f58cbf3c22f162410ac360e615b84757))

## [0.11.0](https://github.com/Juargo/mirach/compare/api-v0.10.0...api-v0.11.0) (2026-10-09)


### Features

* **api:** accept Google ID tokens issued for the iOS client ([e1ad76f](https://github.com/Juargo/mirach/commit/e1ad76f60c08489b03beda9ae1ffef04986c98a4))
* **api:** accept Google ID tokens issued for the iOS client ([49359ac](https://github.com/Juargo/mirach/commit/49359ac3385df96e873fba7315f19838f27b3abf))
* **api:** add a stable code to 401 responses ([b2a6601](https://github.com/Juargo/mirach/commit/b2a6601fb23e2f84c7ac67233af8490a35fe34d3))
* **api:** add account deletion use case and repository ([299e283](https://github.com/Juargo/mirach/commit/299e28326922f9ee3ad96879f1216b0c80bdf4c0))
* **api:** add DELETE /api/cuenta for in-app account deletion ([9d40f78](https://github.com/Juargo/mirach/commit/9d40f78cfa1dcb8cefeaa0cad1ecfce796308811))
* **api:** add DELETE /api/cuenta for in-app account deletion ([b61c1ff](https://github.com/Juargo/mirach/commit/b61c1ff0e1a9eb5548cbbf249f87297ca796f484))
* **api:** add the Apple token exchange and revoke client ([3e6ef4d](https://github.com/Juargo/mirach/commit/3e6ef4d5d5abcf2ff27228a22c70487806a57ff5))
* **api:** add the appleSub column and the Apple identity repository ([bdcdd90](https://github.com/Juargo/mirach/commit/bdcdd908609cd072b68f29c0b2dc74305043af63))
* **api:** close the contract gaps found by the screen catalog ([5f57ab2](https://github.com/Juargo/mirach/commit/5f57ab282e78c51d3986972ede6552c8aa89b661))
* **api:** drop the demo columns and delete demo users ([1e77208](https://github.com/Juargo/mirach/commit/1e77208ea03d86879f63467270a62ae1bdc7f3e5))
* **api:** drop the demo columns and delete demo users ([acdc042](https://github.com/Juargo/mirach/commit/acdc04269f7ee11a79f2fe3ecacfc8f454cd35ed))
* **api:** expose esInterna on categories ([3523aa0](https://github.com/Juargo/mirach/commit/3523aa0a25e6d52363a52d2c1e6b6cd92ce37e39))
* **api:** expose POST /api/auth/apple/token behind APPLE_BUNDLE_ID ([c2ef9a8](https://github.com/Juargo/mirach/commit/c2ef9a8caebb13142aec55caecc1ecad06ebc5d1))
* **api:** expose POST /api/auth/apple/token behind APPLE_BUNDLE_ID ([5f384f0](https://github.com/Juargo/mirach/commit/5f384f00e53bc21dd7f81c65a10cd9b83cb3352a))
* **api:** list the months that have movements ([b393dbe](https://github.com/Juargo/mirach/commit/b393dbe1961342de9dcc72406c8036bc3cf2f3e7))
* **api:** list the months that have movements ([48c0ca5](https://github.com/Juargo/mirach/commit/48c0ca53f84a3079fa41a81b121cce8bec4ca036))
* **api:** pin and document list ordering ([1f84ad4](https://github.com/Juargo/mirach/commit/1f84ad4eece00de7dde15173ee7a4272154e709c))
* **api:** return each bucket's share of monthly spend ([2875793](https://github.com/Juargo/mirach/commit/287579346e97bb99d76a4d3d3b1eb37b64ec16d8))
* **api:** return each bucket's share of monthly spend ([43c8649](https://github.com/Juargo/mirach/commit/43c8649c6204c6f24293e08979d3d6e0a7c20163))
* **api:** revoke the Apple token on account deletion ([d8f4053](https://github.com/Juargo/mirach/commit/d8f4053e7ce372d9c4a1dc97fd2ffacb7ae62b39))
* **api:** revoke the Sign in with Apple token on account deletion ([0e22293](https://github.com/Juargo/mirach/commit/0e2229301594321f0a758ec2978a12fae1e2c117))
* **api:** Sign in with Apple (verifier, login, POST /api/auth/apple/token) ([19b3b3e](https://github.com/Juargo/mirach/commit/19b3b3e3f81dfadbc1169564587a6319a3203bdb))
* **api:** sign the Apple client secret ([57537cd](https://github.com/Juargo/mirach/commit/57537cdfb21459ee54a60bcf3ac12eac20f27f5a))
* **api:** store the Apple refresh token on sign-in ([cfb6feb](https://github.com/Juargo/mirach/commit/cfb6feb1325285c043d68a73ca045c538ce84143))
* **api:** verify Apple identity tokens and log in with Apple ([ebdfed9](https://github.com/Juargo/mirach/commit/ebdfed9e6882eb53fd25d6cfd8ff85db85f1ecba))


### Bug Fixes

* **api:** drain background tasks before shutting down ([0bbbcb8](https://github.com/Juargo/mirach/commit/0bbbcb8598b7713fe2f90c0ecf567fd86f6851df))
* **api:** drain background tasks scheduled during shutdown ([504807b](https://github.com/Juargo/mirach/commit/504807ba91a642ff8e7ab73e8433cfa36c34d86f))
* **api:** emit nullable fields in a form the Swift client generator supports ([908f41f](https://github.com/Juargo/mirach/commit/908f41f323721862a4d82d4e7b564a11bad8e1ae))
* **api:** emit OpenAPI 3.0.3 so the Swift client keeps nullable fields ([e66f529](https://github.com/Juargo/mirach/commit/e66f529f815740ea8b9a167f6a243f070e67b293))
* **api:** list null in nullable enums for OpenAPI 3.0.3 ([7cb2891](https://github.com/Juargo/mirach/commit/7cb28916abe14ff4ac9a42c84ff59a0bb1b5a481))
* **api:** only keep an Apple refresh token issued for the same identity ([ee5b8d8](https://github.com/Juargo/mirach/commit/ee5b8d8def40cf700ce257a73020614ed6e67e1f))
* **api:** reject demo sessions on manual transaction reclassification ([51b32af](https://github.com/Juargo/mirach/commit/51b32afb56a563fd408fdcf262738aca36c346a3))
* **api:** reject demo sessions on manual transaction reclassification ([2a99b5c](https://github.com/Juargo/mirach/commit/2a99b5c284aab1ac0befee5e27c691ee40ab829b))
* **api:** resolve concurrent Apple signups that collide on the email index ([d4457c8](https://github.com/Juargo/mirach/commit/d4457c870f5964329ee4b01f3d4ff442c6457bcc))
* **api:** tell exchange failures from storage failures in the logs ([521865a](https://github.com/Juargo/mirach/commit/521865a354dc6bbe045a1b57af24daecdbd4ead3))
* **api:** treat an undecodable password hash as a mismatch ([20dd1ec](https://github.com/Juargo/mirach/commit/20dd1eccd2bff6221ee847cebd230992d75c6da8))
* **api:** use "Deseos" and neutral Spanish in user-facing messages ([bea5caf](https://github.com/Juargo/mirach/commit/bea5caf615ede0fff72fec7ba50aaec9bf0d28d7))
* **api:** use "Deseos" and neutral Spanish in user-facing messages ([63fcea0](https://github.com/Juargo/mirach/commit/63fcea081ec24ae923b25f14abdbfb5bbef05ce6))


### Performance

* **api:** exchange the Apple code after the sign-in response ([cf792c8](https://github.com/Juargo/mirach/commit/cf792c85025fbdc4ba856cc8172142270a5df972))


### Refactors

* **api:** drop the demo flag from the session and auth/me ([fcf6e54](https://github.com/Juargo/mirach/commit/fcf6e544f58d9e6fe39b334752bb619f7e874e0b))
* **api:** name the shared Google client ID suffix for every platform ([4305a82](https://github.com/Juargo/mirach/commit/4305a824533bef26acb372c92d70e109d97cc862))
* **api:** narrow the identity email to a string ([8b90f15](https://github.com/Juargo/mirach/commit/8b90f15cb7c9b159210d54890b89d653e12060bf))
* **api:** remove the demo entry point and cleanup job ([c764850](https://github.com/Juargo/mirach/commit/c76485060be5a0b062bfbe38a021ecbe1f64b745))
* **api:** remove the demo entry point and cleanup job ([7992d10](https://github.com/Juargo/mirach/commit/7992d1072b090e07788e2fec16b1265dc0fdb703))
* **api:** remove the demo read-only gates and the session demo flag ([1dad4b4](https://github.com/Juargo/mirach/commit/1dad4b47a2a38ed87dbdafd2907f8c1be7ff651c))
* **api:** remove the demo read-only gates from use cases and routes ([9af734c](https://github.com/Juargo/mirach/commit/9af734c2bdf3aa45428cd6dcf164c8fc2eefbfd3))
* **api:** require the background task tracker ([31b776b](https://github.com/Juargo/mirach/commit/31b776bac7429689561b1f4aa749d1f27ee4e3ac))
* **api:** reuse the error-name helper ([b1eb3f4](https://github.com/Juargo/mirach/commit/b1eb3f421d92a08a5f7a9e03e18836b7b7d9041a))


### Documentation

* add the repository guide for Mirach ([d62c565](https://github.com/Juargo/mirach/commit/d62c565064f8a80dee73ee040a1070f75295335d))
* **adr:** record Apple token revocation (ADR-049) ([f847811](https://github.com/Juargo/mirach/commit/f8478113d20a50854f4ad3f1e43bdf42abc19094))
* **api:** apply the additive Apple migration before the deploy, not after ([fdfa274](https://github.com/Juargo/mirach/commit/fdfa274711b31d06380216cc7dbaa66b86fbd8ae))
* **api:** declare upload and category error codes in OpenAPI ([225a5f6](https://github.com/Juargo/mirach/commit/225a5f65d685ff60b4baea4e06af8361b34a24fd))
* **api:** keep the Apple client contract doc on its interface ([7add126](https://github.com/Juargo/mirach/commit/7add126f15ccdbfa542ea3f5a9b6f294799ae5b9))

## [0.10.0](https://github.com/Juargo/MoneyDiary/compare/api-v0.9.0...api-v0.10.0) (2026-09-25)


### ⚠ BREAKING CHANGES

* **api:** GET /api/resumen no longer returns `cantidadSinCategoria` and its `buckets` array now has 3 entries instead of 4 (SinCategoria dropped). GET /api/resumen/semaforo no longer returns a `sinCategoria` object. GET /api/buckets/SinCategoria and its /detalle variant now respond 400 instead of 200.

### Features

* **api:** con el catalogo caido la ingesta rechaza, no guarda a medias ([6637893](https://github.com/Juargo/MoneyDiary/commit/6637893efe697c7b98a8010caa75877ff1c1335b))
* **api:** con el catálogo caído la ingesta rechaza, no guarda a medias ([98705b8](https://github.com/Juargo/MoneyDiary/commit/98705b8030aaad29381803d44f97b667baf62367)), closes [#778](https://github.com/Juargo/MoneyDiary/issues/778)
* **api:** las filas sin bucket se leen como Gustos · Desconocido ([2f7c41f](https://github.com/Juargo/MoneyDiary/commit/2f7c41fae378b942b48a0073e04d446a56c8120b))
* **api:** las filas sin bucket se leen como Gustos · Desconocido ([deae086](https://github.com/Juargo/MoneyDiary/commit/deae086912303785eee6bd34140d92201a4b00cf))
* **api:** migra las filas de bucket-sincategoria a Gustos · Desconocido y borra el bucket ([d87f53b](https://github.com/Juargo/MoneyDiary/commit/d87f53b7a00c797386e983603ea99805777393d7))
* **api:** migra las filas de bucket-sincategoria y borra el bucket ([96fc36f](https://github.com/Juargo/MoneyDiary/commit/96fc36f87f1959b951a4ae962f66e2287ca00f7b))
* **api:** remove Bucket.SinCategoria from domain and HTTP contract ([dce8542](https://github.com/Juargo/MoneyDiary/commit/dce8542c740e8d2619c4b9a29bdf99cf14167092))
* **api:** si el writer de buckets falla, la ingesta se revierte entera ([17e8bc5](https://github.com/Juargo/MoneyDiary/commit/17e8bc5f27bb7de6603950c51821a840a39d934a))
* **api:** si el writer de buckets falla, la ingesta se revierte entera ([f62c7c2](https://github.com/Juargo/MoneyDiary/commit/f62c7c259e3787f0e1d3bcdd7405b4542c40115c)), closes [#778](https://github.com/Juargo/MoneyDiary/issues/778)


### Bug Fixes

* **api:** el mapeo plantilla → categoría vive en un solo lugar ([c7d3e4d](https://github.com/Juargo/MoneyDiary/commit/c7d3e4d7a4c2334e2bbb0a2a1dfc7a74f4002d3f)), closes [#778](https://github.com/Juargo/MoneyDiary/issues/778)
* **api:** el mapeo plantilla a categoria vive en un solo lugar ([0b2a9a8](https://github.com/Juargo/MoneyDiary/commit/0b2a9a8cb2c41c901aa2d0f34e3dce3272168b8a))
* **api:** el mensaje de catalogo incompleto deja de pedir algo imposible ([30ab231](https://github.com/Juargo/MoneyDiary/commit/30ab2315703b55c47ffb00e67e0b6dfc785f2f21))
* **api:** el mensaje de catálogo incompleto deja de pedir algo imposible ([12fbeb3](https://github.com/Juargo/MoneyDiary/commit/12fbeb3b066049e6e6f821d00b8f3aec69506a24)), closes [#778](https://github.com/Juargo/MoneyDiary/issues/778)
* **api:** en la migración el bucket sigue a la categoría ya asignada ([f9eec29](https://github.com/Juargo/MoneyDiary/commit/f9eec296e8e138dc2124cea5ee84965400f816b7))
* **api:** reattach decidirEscritura's docblock after eslint --fix reflow ([278b65e](https://github.com/Juargo/MoneyDiary/commit/278b65ebb304b7e493f4d959d93d18049196a8d9))


### Refactors

* **api:** categorizar distingue "sin coincidencia" sin usar SinCategoria como centinela ([143f6b3](https://github.com/Juargo/MoneyDiary/commit/143f6b32467b12027faa3b915ff9061310561483))
* **api:** categorizar distingue "sin coincidencia" sin usar SinCategoria como centinela ([6b6daf0](https://github.com/Juargo/MoneyDiary/commit/6b6daf0033b1f42bf6a019169007c42e0367f8d7))


### Documentation

* **api:** quita el árbol de fixtures de CLAUDE.md, derivable del repo ([36ebb31](https://github.com/Juargo/MoneyDiary/commit/36ebb31cd9739f39df95dfe1432cd33e23460019))
* **api:** quita el árbol de fixtures de CLAUDE.md, derivable del repo ([d253ca5](https://github.com/Juargo/MoneyDiary/commit/d253ca503ecba5a46792daac7422ef915867e169))

## [0.9.0](https://github.com/Juargo/MoneyDiary/compare/api-v0.8.0...api-v0.9.0) (2026-09-23)


### Features

* **api,web:** la ingesta rechaza un catalogo incompleto en vez de degradar ([44cdcae](https://github.com/Juargo/MoneyDiary/commit/44cdcae55c470031418bc64f0bad1d7405a6bfc6))
* **api,web:** la ingesta rechaza un catálogo incompleto en vez de degradar ([98acfba](https://github.com/Juargo/MoneyDiary/commit/98acfba47541ba83896f1fe29ff4a637e4ac98c4)), closes [#778](https://github.com/Juargo/MoneyDiary/issues/778)
* **api:** backfill de SinCategoria a Gustos · Desconocido ([fef91fe](https://github.com/Juargo/MoneyDiary/commit/fef91fe77213894898f5377ca3e86074557308f7))
* **api:** backfill de SinCategoria a Gustos · Desconocido ([a00c5a1](https://github.com/Juargo/MoneyDiary/commit/a00c5a1ce35939b38a8f2eeaabde5dca414d6fe4)), closes [#778](https://github.com/Juargo/MoneyDiary/issues/778)
* **api:** borrar una categoría reasigna sus movimientos, no los deja huérfanos ([326daa8](https://github.com/Juargo/MoneyDiary/commit/326daa844b7bdfc0df8507227a88c0db34b8ea84))
* **api:** borrar una categoría reasigna sus movimientos, no los deja huérfanos ([6db117a](https://github.com/Juargo/MoneyDiary/commit/6db117ae5c6ed26721d0786c9501857d97fe78f6)), closes [#778](https://github.com/Juargo/MoneyDiary/issues/778)
* **api:** lo no clasificado nace en Gustos · Desconocido, no en SinCategoria ([3512636](https://github.com/Juargo/MoneyDiary/commit/35126369da387f6544d7e2278f3b3e7bf29227e7))
* **api:** lo no clasificado nace en Gustos · Desconocido, no en SinCategoria ([73ff81d](https://github.com/Juargo/MoneyDiary/commit/73ff81d3bc684b8b62dc9f328bc7835765c4fc08)), closes [#778](https://github.com/Juargo/MoneyDiary/issues/778)
* **api:** marca las categorías internas y prohíbe editarlas o eliminarlas ([e22e65d](https://github.com/Juargo/MoneyDiary/commit/e22e65d598c634ee37ae4b7c3310df2dab1fcc5c))
* **api:** marca las categorías internas y prohíbe editarlas o eliminarlas ([e8c20b7](https://github.com/Juargo/MoneyDiary/commit/e8c20b781973401e5abd84dcc787ac5880acf59a)), closes [#778](https://github.com/Juargo/MoneyDiary/issues/778)
* **api:** marca las Desconocido preexistentes como internas (CA-07) ([a275426](https://github.com/Juargo/MoneyDiary/commit/a27542686a2bc5973a86c9758abbcd8152f25b71))
* **api:** script para marcar las Desconocido preexistentes como internas ([970d8e1](https://github.com/Juargo/MoneyDiary/commit/970d8e19f1f4998159351b06eba025507c8833d0)), closes [#778](https://github.com/Juargo/MoneyDiary/issues/778)

## [0.8.0](https://github.com/Juargo/MoneyDiary/compare/api-v0.7.0...api-v0.8.0) (2026-09-21)


### Features

* agrega una categoría Desconocido por bucket, con el ícono circle-help ([44f00c1](https://github.com/Juargo/MoneyDiary/commit/44f00c1c14e95a7d39742e5eb0ff9cd8442bd2bd))
* agrega una categoría Desconocido por bucket, con el ícono circle-help ([17e5b0d](https://github.com/Juargo/MoneyDiary/commit/17e5b0df2f4d0a34340837dac40be9b73a50c48d))
* **api:** add curated icon allowlist value object and domain error ([c9b1cf6](https://github.com/Juargo/MoneyDiary/commit/c9b1cf60be7743892a48a43f19082904caeae923))
* **api:** add nullable Categoria.icono column ([0f4991d](https://github.com/Juargo/MoneyDiary/commit/0f4991d882b17c7052d206c4dfbfc98662d47fce))
* **api:** agrega Cuentas, Internet y telefonía, Comida y Ropa a la plantilla ([3d143c0](https://github.com/Juargo/MoneyDiary/commit/3d143c05bc230e323c978116ae739858bb02ae0d))
* **api:** agrega la categoría Deuda a la plantilla por defecto ([23b2d05](https://github.com/Juargo/MoneyDiary/commit/23b2d05bec0aa438604bc72c8524d7be70486301))
* **api:** agrega la categoría Deuda a la plantilla por defecto ([6e06b6b](https://github.com/Juargo/MoneyDiary/commit/6e06b6b3f784d97d83c7b1f1603a13da20a41086))
* **api:** agrega reader y resolver de último período con datos ([86e20a7](https://github.com/Juargo/MoneyDiary/commit/86e20a7af9a37c4236debbc7d581f6fec64b0b9f))
* **api:** allowlist de íconos de categoría, columna icono y defaults de seed ([b68b448](https://github.com/Juargo/MoneyDiary/commit/b68b44818583ab385246c371a88b6ff7631f4952))
* **api:** expose categoria icono in bucket detalle groups ([ad4fd55](https://github.com/Juargo/MoneyDiary/commit/ad4fd559c00a2006973cffb9af0cbdd2228c88f6))
* **api:** icono en el contrato HTTP de categorías y regeneración de api-client ([99ef7fd](https://github.com/Juargo/MoneyDiary/commit/99ef7fda7393723f2b5d16131ce5e83058329ece))
* **api:** icono en los grupos del detalle del mes y aislamiento del catálogo ([eade61a](https://github.com/Juargo/MoneyDiary/commit/eade61a82d98ca429aad2a6cab761de1ff88dd0d))
* **api:** loguea el code de maquina del error en el log del servidor ([5c17272](https://github.com/Juargo/MoneyDiary/commit/5c172724f8ddbd383d9fbb1b784bd420ad837183))
* **api:** loguea el código de máquina del error en el log del servidor ([23a6436](https://github.com/Juargo/MoneyDiary/commit/23a6436200d4ea4ab81b63728b7baee159875b70))
* **api:** ordena el detalle de bucket por monto descendente ([b77a44c](https://github.com/Juargo/MoneyDiary/commit/b77a44c147e5a0de0a41b67c6712060ecfe5d76a))
* **api:** ordena el detalle de bucket por monto descendente ([1ec75a1](https://github.com/Juargo/MoneyDiary/commit/1ec75a1626fe021b1e8bf0d88627765d1913b260))
* **api:** periodo ausente resuelve al último mes con datos del usuario ([3c547a8](https://github.com/Juargo/MoneyDiary/commit/3c547a820f0286469f92e6dfbf563a2be677779d))
* **api:** período ausente resuelve al último mes con datos del usuario ([26d428f](https://github.com/Juargo/MoneyDiary/commit/26d428fbf1e3eb45296e674c932728248a8c2f25))
* **api:** seed default category icons on catalog materialization ([9861ad1](https://github.com/Juargo/MoneyDiary/commit/9861ad18f5408d3d4251d46ac648e2fa30f85092))
* **api:** thread categoria icono through the HTTP contract ([331b7ad](https://github.com/Juargo/MoneyDiary/commit/331b7adb3f2c19ae0a97459b164aba9fc7374167))
* **api:** validar y persistir icono al crear y actualizar categoría ([d9d074b](https://github.com/Juargo/MoneyDiary/commit/d9d074b7ebf2e57bd005af713e44359e527b972d))
* **api:** validate and persist categoria icono on create/update ([09a6595](https://github.com/Juargo/MoneyDiary/commit/09a6595f3f7ce7850015f780efdc3afcdcbe4879))
* **catalogo:** agregar categorías Cuentas, Internet y telefonía, Comida y Ropa ([9540c36](https://github.com/Juargo/MoneyDiary/commit/9540c361c823bc0737356fd43621263a6e536cf9))
* iconografía de categorías elegida por el usuario (US-067) ([b8f3a6e](https://github.com/Juargo/MoneyDiary/commit/b8f3a6e1c4a9f869b4bedaed5ef7361d86764a46))


### Bug Fixes

* **api:** el int-spec del seed afirmaba nombres únicos, no pares únicos ([36897dd](https://github.com/Juargo/MoneyDiary/commit/36897dd5db9b03a18348e337333e5ac4e27bd45a))
* **api:** keep categoria icono out of the flat bucket detalle contract ([c2c6cdc](https://github.com/Juargo/MoneyDiary/commit/c2c6cdcf224d90e9920d7d26b56eb8877f8199eb))


### Refactors

* **api:** keyea la plantilla de catálogo por (bucket, nombre) ([1e9d54d](https://github.com/Juargo/MoneyDiary/commit/1e9d54d2a922126a226994f131e027939f72dc8f))
* **api:** keyea la plantilla de catálogo por (bucket, nombre) ([745a2e0](https://github.com/Juargo/MoneyDiary/commit/745a2e0972c80bb8afc0f33a4ee382e50d822a79))
* **api:** narrow seed catalog icono to the template icon type ([e10a46c](https://github.com/Juargo/MoneyDiary/commit/e10a46c805f562eb2694bf2f691eeee820b65ce3))


### Documentation

* **api:** actualiza el default de periodo ausente en CLAUDE.md ([59747e0](https://github.com/Juargo/MoneyDiary/commit/59747e0d3b6b36a55251934f9ecdf62f5bc31c09))

## [0.7.0](https://github.com/Juargo/MoneyDiary/compare/api-v0.6.0...api-v0.7.0) (2026-09-15)


### Features

* **api:** aceptar fechas con guión en cartolas BCI (Slice 2) ([54900cb](https://github.com/Juargo/MoneyDiary/commit/54900cb32924166fe12136917fab500f4221e20b))
* **api:** aceptar separador "-" en fechas BCI de fila (D-04) ([43664a0](https://github.com/Juargo/MoneyDiary/commit/43664a0ea3e52b3e74c740d3b3da070261d50fa9))
* **api:** agrega PdfProtegidoError para PDFs cifrados con password ([ca99ca7](https://github.com/Juargo/MoneyDiary/commit/ca99ca7dc604e85d7f98fd56bd4497760f4d914b))
* **api:** agregar SinMovimientosError de dominio (Fase 16, D-08) ([ce7289b](https://github.com/Juargo/MoneyDiary/commit/ce7289b744fdc5d632633088ce08f35d87c4f8bd))
* **api:** BCI activa el rescate por borde derecho en cargo (Slice 3b) ([6120b0c](https://github.com/Juargo/MoneyDiary/commit/6120b0cea6b004d97e6a96247e6a3608e5d89a90))
* **api:** canal de error de preview + mapeo D-03 completo para PDF protegido ([47eb424](https://github.com/Juargo/MoneyDiary/commit/47eb424ec4bd3a0150e08e5363aefa4dfdbbd096))
* **api:** cargo de BCI opta por rescate de borde derecho (AD-01/AD-03) ([b595e77](https://github.com/Juargo/MoneyDiary/commit/b595e772537ac5cf19b0657a9a741b551f8ae75d))
* **api:** cero movimientos es error de app, no éxito silencioso (Fases 17-20) ([383ef29](https://github.com/Juargo/MoneyDiary/commit/383ef295caeb99420d355cb2952ec8bc7fb4b779))
* **api:** cero movimientos es error explícito, no éxito silencioso (Slice 4) ([3f35974](https://github.com/Juargo/MoneyDiary/commit/3f35974fef5a9327ebe5e5627633c2cdb54c05f8))
* **api:** contrato Zod acepta password opcional en preview/commit ([4afe8c9](https://github.com/Juargo/MoneyDiary/commit/4afe8c9239b6578324c1d6370db6a1b0a36c53b6))
* **api:** distingue un PDF protegido con contraseña de uno inválido ([f71ec1f](https://github.com/Juargo/MoneyDiary/commit/f71ec1f09c7baf73078dd4af91e0c0e39ffdf62a))
* **api:** el contrato acepta password y preview deja de descartar el code ([f58d28d](https://github.com/Juargo/MoneyDiary/commit/f58d28d8dd775d6399f798d9f3e88ad80598c825))
* **api:** enhebra la contraseña por el pipeline PDF y excluye el error del historial ([b7e8bd5](https://github.com/Juargo/MoneyDiary/commit/b7e8bd50a06273ec1eb4689dbce0647bd444f732))
* **api:** extractor de PDF detecta password requerida/incorrecta ([c917323](https://github.com/Juargo/MoneyDiary/commit/c917323cf3203b8d2c32988d5e83b7ca6a87f094))
* **api:** geometría de columnas de BCI para ambas variantes (Slice 3) ([9d9b8b5](https://github.com/Juargo/MoneyDiary/commit/9d9b8b54d2937f6a6f48b6593ae40277743287f8))
* **api:** geometría y ancla PERIODO de BCI para la 2ª variante de cartola ([8064d87](https://github.com/Juargo/MoneyDiary/commit/8064d87be5650abf5e13ea8af8ee6a625c373e2e))
* **api:** los 3 ports/adapters PDF aceptan password opcional ([151c2c7](https://github.com/Juargo/MoneyDiary/commit/151c2c72045353d01e9c523b6fc9e688571f06ee))
* **api:** mapear SIN_MOVIMIENTOS a 400 en las 3 rutas de ingesta (Fases 21-22) ([aa9fded](https://github.com/Juargo/MoneyDiary/commit/aa9fded9eb7abb13ff4d795ee307af0a65f08e16))
* **api:** maquinaria de rescate por borde derecho, dormida (Slice 3a) ([a6b528f](https://github.com/Juargo/MoneyDiary/commit/a6b528f853c19f7898badd82273bfaa06ba47cb7))
* **api:** parsear la 2ª variante de cartola BCI + fin del fallo silencioso (plan) ([18fd9de](https://github.com/Juargo/MoneyDiary/commit/18fd9de0af53edb4b9eda7a94159204c804b6dc4))
* **api:** pipeline compartido y preview forwardean password de PDF ([6f447b9](https://github.com/Juargo/MoneyDiary/commit/6f447b971267075827d8f6dc6e4ccbe2dc04d6b0))
* **api:** rescate por borde derecho en token-grouping (AD-01/AD-02) ([0e36b04](https://github.com/Juargo/MoneyDiary/commit/0e36b04df3e6da1d0c7cd93b313ccb9c65a6babe))
* ingesta de cartolas PDF protegidas con contraseña ([b3f8749](https://github.com/Juargo/MoneyDiary/commit/b3f8749c6536c688c231433b51a2880cea89c60a))


### Bug Fixes

* **api:** commit de ingesta no registra FALLIDA para PDF protegido (D-09) ([db4f72e](https://github.com/Juargo/MoneyDiary/commit/db4f72e25c3029336832d68f2e3866fbe867d3b4))
* **api:** ignorar la fila de valores de totales BCI tras aceptar "-" (D-05) ([04917ae](https://github.com/Juargo/MoneyDiary/commit/04917aef14543c27ef1dee4e06976e8f62019c47))
* **api:** propagar rescateBordeDerecho por el map de normalización (Trap 5) ([85e8989](https://github.com/Juargo/MoneyDiary/commit/85e898986ad0dfaad4b272790d27ec41801740b7))
* **deps:** bajar de 27 a 3 las vulnerabilidades high del árbol ([b198c7e](https://github.com/Juargo/MoneyDiary/commit/b198c7e5c574d5fb01c0cf9a13c427bd1e043a37))
* **deps:** bajar de 27 a 3 las vulnerabilidades high del árbol ([aa94f0b](https://github.com/Juargo/MoneyDiary/commit/aa94f0b1ad9a5af00f777ce0a5c8f77a92eb6ac2))


### Documentation

* **api:** auditar bandas de dinero de BancoEstado, Banco de Chile y Santander ([d66dcc3](https://github.com/Juargo/MoneyDiary/commit/d66dcc30f0371540fcfb20f43466993fb039be36))
* **api:** justifica el MD5 del generador de fixtures ante CodeQL ([effcad7](https://github.com/Juargo/MoneyDiary/commit/effcad709a5beeae2c46e79a9ce22825181bce95))

## [0.6.0](https://github.com/Juargo/MoneyDiary/compare/api-v0.5.1...api-v0.6.0) (2026-09-07)


### Features

* **api:** endpoint para reevaluar los patrones sobre transacciones persistidas ([31e732d](https://github.com/Juargo/MoneyDiary/commit/31e732d339a6ed8f1946c0582d68f14375edf727))
* **api:** endpoint para reevaluar los patrones sobre transacciones persistidas ([7a82878](https://github.com/Juargo/MoneyDiary/commit/7a82878fb3814c06eb278e9613613afa8476151b))


### Bug Fixes

* **api:** traducir el P2002 del catálogo de categorías a 409, no a 500 ([eeebbba](https://github.com/Juargo/MoneyDiary/commit/eeebbbaf108ec6e76415df8679e6ac6039953aab))
* **api:** traducir el P2002 del catálogo de categorías a 409, no a 500 ([b2fd8ce](https://github.com/Juargo/MoneyDiary/commit/b2fd8ce2ca00fd29de382c41ba1b10854f36043f))

## [0.5.1](https://github.com/Juargo/MoneyDiary/compare/api-v0.5.0...api-v0.5.1) (2026-09-05)


### Bug Fixes

* **api:** no anunciar el stack en X-Powered-By y enmascarar la key de test en CI ([ebed897](https://github.com/Juargo/MoneyDiary/commit/ebed8972e938ced0ad00f96014b844142ef16d58))
* **api:** no anunciar el stack en X-Powered-By y enmascarar la key de test en CI ([cbc2699](https://github.com/Juargo/MoneyDiary/commit/cbc2699ccc286b89c85e5e401d9044cd9d236416))

## [0.5.0](https://github.com/Juargo/MoneyDiary/compare/api-v0.4.1...api-v0.5.0) (2026-09-03)


### Features

* **api:** categoría names are unique per bucket, not per user (ADR-042) ([dd9d428](https://github.com/Juargo/MoneyDiary/commit/dd9d4283cba05e192005ee71854a8b439fd4820a))
* **api:** crear categoría con patrones en una sola transacción (PR1/4) ([acc97ba](https://github.com/Juargo/MoneyDiary/commit/acc97badca0a4c506874a2e05309f591a7bd916b))
* **api:** create account automatically on first Google login ([fc7e587](https://github.com/Juargo/MoneyDiary/commit/fc7e587f19079f8db07fabacaa4b8c7ba9bfe563))
* **api:** create account automatically on first Google login ([6a0854c](https://github.com/Juargo/MoneyDiary/commit/6a0854ce2786f4195be713cbae443aa8f13325d2))
* **api:** create categoría with nested patrones atomically (CAT038-10/11) ([e39e4a8](https://github.com/Juargo/MoneyDiary/commit/e39e4a80d1e0140328e2c767bc8c24cbfde80c66))
* **api:** enforce per-bucket categoria name uniqueness on create ([0ab5c10](https://github.com/Juargo/MoneyDiary/commit/0ab5c1097b2528e4ef951f7c243fb4d550268513))
* **api:** guard catalogo template against cross-bucket name collisions ([31dfa6c](https://github.com/Juargo/MoneyDiary/commit/31dfa6c13536288ff219c07f4de50e060a9d01e1))
* **api:** manual movement deletion endpoint (ADR-040) ([70ab4f5](https://github.com/Juargo/MoneyDiary/commit/70ab4f5e59bb33aa6ca89552d2968929bddbc5db))
* **api:** manual movement deletion endpoint (ADR-040) ([63926c1](https://github.com/Juargo/MoneyDiary/commit/63926c1b4eabd447cee1186224de1c2fe4ba632a))
* **api:** project origen onto the gasto detail wire (D-02) ([b5d3ecd](https://github.com/Juargo/MoneyDiary/commit/b5d3ecd1e2610b63b9dd95d545208315177472e0))
* **api:** project origen onto the gasto detail wire (D-02) ([8d209ae](https://github.com/Juargo/MoneyDiary/commit/8d209aea41645a1399ddf0599ebf6b5ad9834e0d))
* **api:** rebrand semaforo advice and diagnosis prose ([2a7062c](https://github.com/Juargo/MoneyDiary/commit/2a7062c5567b0f3dd86e73981f1171331a92cffb))
* **api:** reclassify contract identifies categoria by id, not name ([df96eee](https://github.com/Juargo/MoneyDiary/commit/df96eee37bf239d68b065910cc8226511c02b3f2))
* **api:** reclassify contract identifies categoría by id, not name (ADR-042) ([1e9d917](https://github.com/Juargo/MoneyDiary/commit/1e9d9176768d0c1f36342faaf708ddc38bc76d3e))
* **api:** widen Categoria uniqueness to (userId, bucketId, nombre) ([55d732c](https://github.com/Juargo/MoneyDiary/commit/55d732cc9b2c76620c477fb6a0680f9335f178d7))
* bucket-aware NOMBRE_DUPLICADO copy across api, web, and mobile ([07fc667](https://github.com/Juargo/MoneyDiary/commit/07fc66720e59f2b88c86c28f8ff7092e2761fc71))
* semaforo hero redesign and estado vocabulary rebrand ([5517dee](https://github.com/Juargo/MoneyDiary/commit/5517dee744ab69aa7373188ccb0773d189557ac8))
* **web,api:** crear categoría con patrones desde la vista previa (tracker) ([404e6a8](https://github.com/Juargo/MoneyDiary/commit/404e6a85560fe17fc3a4daa5d2c5cce90da578d5))


### Bug Fixes

* **api:** align ICategoriaRepository test doubles with crearConPatrones ([cf55caf](https://github.com/Juargo/MoneyDiary/commit/cf55caf33b7d3c33ec75bb43e17ef3e0b518ac68))
* **api:** BCI PDF cartola parsing - recalibrated column bands and literal-zero rows ([da94baf](https://github.com/Juargo/MoneyDiary/commit/da94baf054ccc194a8c3627fff29a8da6b3b56b1))
* **api:** recalibrate Banco de Chile PDF column bands ([b20eb2a](https://github.com/Juargo/MoneyDiary/commit/b20eb2ad8b9cff6dc7ad4f8f51e972f739fea74c))
* **api:** recalibrate Banco de Chile PDF column bands ([379be5d](https://github.com/Juargo/MoneyDiary/commit/379be5d337a746cc73b78116d6ea3a355824fdfc))
* **api:** recalibrate BCI PDF column bands and skip literal-zero rows ([c3fb756](https://github.com/Juargo/MoneyDiary/commit/c3fb7564eb3f2a7ff6179e6111803af519f74eac))
* **api:** sync gasto origen field into mobile fixtures and e2e assertion ([8b45df2](https://github.com/Juargo/MoneyDiary/commit/8b45df2572dd76eee78e4f43944c495d139667ca))
* **api:** validate the resulting pair on every categoria PATCH path ([746537d](https://github.com/Juargo/MoneyDiary/commit/746537d3acb1f20be70c093d7e68c63dbe1a49bb))


### Refactors

* **api:** existeNombre takes a bucket-scoped criterion object ([e1ae3c2](https://github.com/Juargo/MoneyDiary/commit/e1ae3c2dea7a8bb6827cd4c360537acf7cec9a27))
* **api:** extract validarPatron from CrearPatronUseCase ([4ce6885](https://github.com/Juargo/MoneyDiary/commit/4ce6885330fef1ecfdc3c6e515e98abf372709bf))
* **api:** route casts the reclassify body to its documented DTO ([b8e41f5](https://github.com/Juargo/MoneyDiary/commit/b8e41f51967cdc2f6c89b1be4394c01385fb59e9))


### Documentation

* **api:** correct two comments still asserting the pre-ADR-042 invariant ([2f820e2](https://github.com/Juargo/MoneyDiary/commit/2f820e2fa76adb2db92c640496428c55d6598796))
* **openspec:** archive categoria-unica-por-bucket ([cf1e555](https://github.com/Juargo/MoneyDiary/commit/cf1e55566b3f6fdda108a0174f7bcb41223cbf40))

## [0.4.1](https://github.com/Juargo/MoneyDiary/compare/api-v0.4.0...api-v0.4.1) (2026-08-29)


### Bug Fixes

* **api:** fail-closed esDemo reads, gate-trip logging, systemic hardening ([f152f2d](https://github.com/Juargo/MoneyDiary/commit/f152f2d5ec97170f5d86f4222770e595270de22a))
* **api:** fail-closed esDemo reads, gate-trip logging, systemic hardening ([02b9f9e](https://github.com/Juargo/MoneyDiary/commit/02b9f9ef245289b4a6ae15b7f54675cddd03c2d9))
* **api:** server-side demo gate on all ingesta write surfaces ([ca3e1ee](https://github.com/Juargo/MoneyDiary/commit/ca3e1eefa6a2c7a0de08cb13158c344f551038ba))
* **api:** server-side demo gate on all ingesta write surfaces ([8ded358](https://github.com/Juargo/MoneyDiary/commit/8ded3586522edcbfd11aceac1aa59a58b07bb381))


### Documentation

* **claude:** move API gotchas to apps/api/CLAUDE.md and trim root ([04e5c06](https://github.com/Juargo/MoneyDiary/commit/04e5c06a75efed054bcb44f7041327f7178a242f))
* **claude:** move API gotchas to apps/api/CLAUDE.md and trim root ([4f096b0](https://github.com/Juargo/MoneyDiary/commit/4f096b0cc9ab1ae7bda70fd706485866532db15c))

## [0.4.0](https://github.com/Juargo/MoneyDiary/compare/api-v0.3.0...api-v0.4.0) (2026-08-22)


### Features

* **api:** add agruparDetallePorCategoria grouping service (US-051 PR1) ([689a9c6](https://github.com/Juargo/MoneyDiary/commit/689a9c6e496f297865d1b3036e86681fba278be0))
* **api:** add BucketDetalleMesResponse schema reusing buckets path params (US-051 PR2) ([0f238b5](https://github.com/Juargo/MoneyDiary/commit/0f238b59b569df677cad54c4db07e1e730b3c0e5))
* **api:** add cantidadSinCategoria to ResumenMes domain VO ([f826777](https://github.com/Juargo/MoneyDiary/commit/f826777d5e00c27aacb7717a9dcd25f674d131a0))
* **api:** add cantidadSinCategoria to ResumenMesDto ([d844d6b](https://github.com/Juargo/MoneyDiary/commit/d844d6bef01b0b8d7d7b45dae1dd97a0e896a352))
* **api:** add cantidadSinCategoria to resumenResponseSchema ([e970689](https://github.com/Juargo/MoneyDiary/commit/e97068994d78c136e96bd7aed4cfb7849cc257a6))
* **api:** add cargos-only count to PrismaResumenMesRepository ([6961e68](https://github.com/Juargo/MoneyDiary/commit/6961e68baaf9811eb32537de5eddf047ee320ab2))
* **api:** add CLP-to-Verde arithmetic for semáforo detail (US-049) ([c63c469](https://github.com/Juargo/MoneyDiary/commit/c63c469f7a2910a8311ded8d2bb6db8e6419382b))
* **api:** add DetalleBucketMesDto mapper with BigInt strings and PII trim (US-051 PR2) ([ac697c9](https://github.com/Juargo/MoneyDiary/commit/ac697c9f7643a3e5389270338c32ac4d6662c3d3))
* **api:** add ingresos-mes app spec and e2e isolation suite (US-052 PR4, 4/4) ([d2749b1](https://github.com/Juargo/MoneyDiary/commit/d2749b1860d1db9225edf3ee8b2cc0b317c3db57))
* **api:** add ingresos-mes operation to OpenAPI appended at end (US-052 PR3) ([e1f7670](https://github.com/Juargo/MoneyDiary/commit/e1f7670d28215491b3ffb0a68905622b3af30b83))
* **api:** add IngresosMesDto mapping monthly incomes (US-052 PR2) ([9ca48c7](https://github.com/Juargo/MoneyDiary/commit/9ca48c7c201a40180025d7e69c75c63434ad1fd9))
* **api:** add IngresosMesResponse schema with strict PII guard (US-052 PR2) ([f43f3f7](https://github.com/Juargo/MoneyDiary/commit/f43f3f7196cdb36726f9a6014e8b3322b5ca327d))
* **api:** add ObtenerDetalleBucketMesUseCase composing both readers (US-051 PR1) ([b38cb32](https://github.com/Juargo/MoneyDiary/commit/b38cb32427a1c2d7f74abae27f6430d7a428423a))
* **api:** add ObtenerIngresosMesUseCase composing the detalle bucket reader (US-052 PR1, 1/4) ([a7939d0](https://github.com/Juargo/MoneyDiary/commit/a7939d04c30ed1fe8fb4392c5b1a39bfdbbe5458))
* **api:** add ObtenerIngresosMesUseCase composing the detalle bucket reader (US-052 PR1) ([81cf80c](https://github.com/Juargo/MoneyDiary/commit/81cf80c53b46a1477f21981ea51a3f5f7c55846c))
* **api:** add ObtenerSemaforoDetalleUseCase (US-049) ([6860280](https://github.com/Juargo/MoneyDiary/commit/686028043fa54e42e35104f7f4169adc08969928))
* **api:** add semáforo detalle DTO, Zod schema, and OpenAPI registration (US-049) ([9ef2deb](https://github.com/Juargo/MoneyDiary/commit/9ef2deb684a6d6e9e3a302ecb275b0f8b9283663))
* **api:** add semáforo diagnosis, advice copy, and detail assembly (US-049) ([012d7fb](https://github.com/Juargo/MoneyDiary/commit/012d7fb033e538b89b866f40fcee06f50d12240e))
* **api:** CLP-to-Verde arithmetic with unconditional re-apply guard (US-049 PR2a, 2/7) ([6dbb8a2](https://github.com/Juargo/MoneyDiary/commit/6dbb8a241ec8388d5e4e5a54e3a84c2a1613f688))
* **api:** commit DTO/routes, composition helpers, MANDATORY no-write test (US-057 PR4) ([ca681f9](https://github.com/Juargo/MoneyDiary/commit/ca681f977887ff1048a7f1f3fe05cb76163b621d))
* **api:** commitIngestaUseCase test-first, full D-11 algorithm (US-057 PR3) ([25222fa](https://github.com/Juargo/MoneyDiary/commit/25222fa222c66854e5fd101c205edfc31a0b1f25))
* **api:** count uncategorized cargos in resumen (US-045 PR-A, 1/2) ([d4651f3](https://github.com/Juargo/MoneyDiary/commit/d4651f3e3bb41afedbb7e1bbe10b984eb9ddde93))
* **api:** domain errors and MovimientoManual VO (US-058 PR1) ([689f5c8](https://github.com/Juargo/MoneyDiary/commit/689f5c85c770e86c2e0199a003ea2dc2764e7a89))
* **api:** domain errors, dedup helpers, shared pipeline use case (US-057 PR1) ([33b7114](https://github.com/Juargo/MoneyDiary/commit/33b7114c50683330cde03b818521fed325245bc2))
* **api:** expose cantidadSinCategoria on the resumen contract (US-045 PR-B, 2/2) ([162cbe8](https://github.com/Juargo/MoneyDiary/commit/162cbe8d56929cb66e3a1b79447d5c3158018961))
* **api:** extend preview use case — full rows, dedup status, suggestions (US-057 PR2-atomic-A2) ([856ffa8](https://github.com/Juargo/MoneyDiary/commit/856ffa8c7f5311dfddb6c030d5b195fc55d5f803))
* **api:** GET /api/resumen/semaforo — HTTP boundary and contract chain (US-049 PR4, 5/7) ([26376e1](https://github.com/Juargo/MoneyDiary/commit/26376e1fdb37b36d92ea3b8d494c738f519322cd))
* **api:** hermetic isolation spec + e2e for bucket detalle mes (US-051 PR4, 4/4) ([17d7f93](https://github.com/Juargo/MoneyDiary/commit/17d7f937d4f948dfae57f0b6391b8c4acb4faf7b))
* **api:** http DTO, Zod schema, routes sibling, composition wiring, OpenAPI (US-058 PR3) ([2630b22](https://github.com/Juargo/MoneyDiary/commit/2630b2295f9c8ef662fce97c710b22db0c539307))
* **api:** integration tests, one-shot regression guard, ADR-026 deprecation note (US-057 PR6) ([0b81c24](https://github.com/Juargo/MoneyDiary/commit/0b81c245d14b743624d51ec7def3ffe30958e97f))
* **api:** MES-BUCKET detail DTO, route, OpenAPI + e2e (US-051 PR2-4, chain correction) ([57b4c01](https://github.com/Juargo/MoneyDiary/commit/57b4c019e134756fd4340b690133d28ca918c3ca))
* **api:** MES-BUCKET grouped detail — application layer (US-051 PR1, 1/4) ([480dad6](https://github.com/Juargo/MoneyDiary/commit/480dad6f50ad28fd02015e24926673fca1925213))
* **api:** MES-INGRESOS detail DTO, route, OpenAPI + e2e (US-052 PR2-4, chain correction) ([9b3c16e](https://github.com/Juargo/MoneyDiary/commit/9b3c16ed118a540f3ed6d7951eb3e1ddd98a3c61))
* **api:** migration relax ingestaId, sentinel adapter, origen column (US-058 PR1-atomic) ([c60ff2d](https://github.com/Juargo/MoneyDiary/commit/c60ff2da62008c33c44009a29b1fd5e25b45d677))
* **api:** ObtenerSemaforoDetalleUseCase (US-049 PR3, 4/7) ([6a46f2b](https://github.com/Juargo/MoneyDiary/commit/6a46f2bd2db8aff085b58d08ae9063f859d8a5ca))
* **api:** openapi schemas + document update, deprecated one-shot, commit path (US-057 PR5) ([c17497d](https://github.com/Juargo/MoneyDiary/commit/c17497df99ed7aa24af2b46ebe1219d186c6a1e4))
* **api:** pin overlay null-categoria and Ingreso immutability semantics (US-057 PR3) ([b7678c8](https://github.com/Juargo/MoneyDiary/commit/b7678c8c19a229f984960b95e2ad435becb4e4f5))
* **api:** regenerate openapi.json and api-client types for cantidadSinCategoria ([464677c](https://github.com/Juargo/MoneyDiary/commit/464677c2af8c2b7d277c9ad559b6067b55ffb8cb))
* **api:** register bucket detalle mes OpenAPI operation (US-051) ([6138ac6](https://github.com/Juargo/MoneyDiary/commit/6138ac69e99e9eefe8e854cd2f2832b232577a97))
* **api:** semáforo diagnosis, advice copy and domain assembly (US-049 PR2b, 3/7) ([5963a99](https://github.com/Juargo/MoneyDiary/commit/5963a9998af72492a14a5d6483e0a02438b0951a))
* **api:** US-057 PR1 — domain errors, dedup helpers, extracted pipeline front ([8627465](https://github.com/Juargo/MoneyDiary/commit/8627465a2524293f0253e9b1f6279a885098bc65))
* **api:** US-057 PR2 — persistence-chain retype + preview extension ([73379ce](https://github.com/Juargo/MoneyDiary/commit/73379ce191f611284deb635406748b717a53e5ca))
* **api:** US-057 PR3 — CommitIngestaUseCase (overlay, dedup re-run, fail-closed catalog) ([4b0762d](https://github.com/Juargo/MoneyDiary/commit/4b0762d3a3176554e6d5ee4d2d2427c0f81c8e8e))
* **api:** US-057 PR4 — commit HTTP route, edits boundary, MANDATORY no-write test ([6f1b189](https://github.com/Juargo/MoneyDiary/commit/6f1b18983698bf972ac3e5250cfdd008a17a6e73))
* **api:** US-057 PR5 — OpenAPI contract: commit operation, extended preview, one-shot deprecated ([233d5c0](https://github.com/Juargo/MoneyDiary/commit/233d5c0de057cb574ca553696c1a2efbb40e54de))
* **api:** US-058 PR1 — domain errors, MovimientoManual VO, sentinel adapter, migration ([13dd840](https://github.com/Juargo/MoneyDiary/commit/13dd8402189040a4d29fab163d4a133dfa07f18f))
* **api:** US-058 PR2 — RegistrarMovimientoManualUseCase (type-first, discriminated union) ([16e6678](https://github.com/Juargo/MoneyDiary/commit/16e66784c65dcc09cc307f3179fdfb01796fa5af))
* **api:** US-058 PR3 — POST /api/movimientos (Zod discriminated union, honest OpenAPI) ([29a2a79](https://github.com/Juargo/MoneyDiary/commit/29a2a79433a53abd2c3683865d2905a7db160ab8))
* **api:** use case for manual movement — Ingreso auto-classify + Gasto cascade (US-058 PR2) ([5154b7b](https://github.com/Juargo/MoneyDiary/commit/5154b7bd897b5686f09875c203c7fb80ae7f3452))
* **api:** widen PrismaResumenAnualRepository with cantidadCargos ([bc677db](https://github.com/Juargo/MoneyDiary/commit/bc677db21d2422664278362d02fcd431b2d88255))
* **api:** widen resumen ports with cantidadCargos, wire through assembly ([f2dc96e](https://github.com/Juargo/MoneyDiary/commit/f2dc96e13798e0e8d01e11cfdd53a66706da01c1))
* **api:** wire GET /api/buckets/:bucket/detalle route + container (US-051) ([e26906b](https://github.com/Juargo/MoneyDiary/commit/e26906bc88ccd2190611d4899a485be7c5eef7e1))
* **api:** wire GET /api/ingresos/mes — route, container, app mount (US-052 PR3) ([722ccad](https://github.com/Juargo/MoneyDiary/commit/722ccadb23d6b838f805ee95761403f85a048b91))
* **api:** wire GET /api/resumen/semaforo route + container (US-049) ([2e9bdd4](https://github.com/Juargo/MoneyDiary/commit/2e9bdd4a06fcbe84227cdd89765970be56aaeb36))


### Bug Fixes

* **api:** address PR1 judgment-day review nits (US-058) ([7c8d9bc](https://github.com/Juargo/MoneyDiary/commit/7c8d9bc0827c72de90ac1f72c262ad28f1b25bca))
* **api:** align preview e2e spec and openapi.json with US-057 contract (US-057 PR2) ([a110a27](https://github.com/Juargo/MoneyDiary/commit/a110a27507dd1ebb8421bd670cbde93fb27e21fb))
* **api:** backward-compatible preview response — legacy estructura/muestra until US-061 (US-057 PR2) ([de29580](https://github.com/Juargo/MoneyDiary/commit/de295806428623b9cc2aa35a1c0966b43748dc12))
* **api:** correct CA-05 resumen accessor, parameterized raw SQL, ADR vocabulary (US-058 PR4 review) ([16f37c9](https://github.com/Juargo/MoneyDiary/commit/16f37c9ccf885ed35e1675f0933f8dae0f1106b8))
* **api:** discriminated-union input, return VO, behavioral D-09 tests (US-058 PR2 review) ([dee8ab3](https://github.com/Juargo/MoneyDiary/commit/dee8ab3a1e4c8fffe219ac10e8a24d72b541ba96))
* **api:** exhaustive error map and isolation test assertions (US-058 PR1 review) ([34ccb95](https://github.com/Juargo/MoneyDiary/commit/34ccb950bf3bfcf4f2b39c9e9907096296b9fb33))
* **api:** honest OpenAPI contract, route tests, safe DTO mapper (US-058 PR3 review) ([22bff50](https://github.com/Juargo/MoneyDiary/commit/22bff5025d21f89a2c186a4d7242aaa0857a8ab8))
* **api:** narrow Gasto bucket type, sync tasks, harden tests (US-058 PR2 R2) ([9254c9b](https://github.com/Juargo/MoneyDiary/commit/9254c9b99ff17a62b915983b46e87ca5e4cd0d9d))
* **api:** replace vacuous ISP type guard in resumen-mes.spec.ts ([b0798b8](https://github.com/Juargo/MoneyDiary/commit/b0798b89564dfeef95d6438e41ea4aefeb62b508))
* **api:** satisfy tsc for ResumenMes fixtures forced by cantidadSinCategoria ([c5d15a7](https://github.com/Juargo/MoneyDiary/commit/c5d15a7dd6c5790a4d12cfaa53c5bb89fbb6f47f))
* **api:** spec wording and D-11 ordering asserts — US-058 PR2 review R3 ([a770aa9](https://github.com/Juargo/MoneyDiary/commit/a770aa9d4f5103cdb98c57cd39205c41dc64da22))
* **api:** supply NOT NULL columns in REG-01 raw inserts, expect 204 on delete (US-058 PR4 CI) ([9a7ec37](https://github.com/Juargo/MoneyDiary/commit/9a7ec3764084b87e4cfc872389454d5cb83f9a14))
* **api:** trim account PII at application boundary for detalle mes-bucket (US-051 PR2) ([743e7af](https://github.com/Juargo/MoneyDiary/commit/743e7af5d07b129296612cd913f225c311e51287))


### Refactors

* **api:** apply PR2 review fixes — resumen contract, stale docs, DI (US-057 PR2) ([50906e7](https://github.com/Juargo/MoneyDiary/commit/50906e7c55dc487060e0c73fee0dcdbc6a332f63))
* **api:** collapse semaforo band thresholds into BANDAS_SEMAFORO table ([b38d714](https://github.com/Juargo/MoneyDiary/commit/b38d71475fcf6a78ca93465e2f179f9a983beeac))
* **api:** compile-time narrow semaforo copy helpers via type predicate ([f0f2d2c](https://github.com/Juargo/MoneyDiary/commit/f0f2d2c092ea7ffbc1fc96e6d49165a2eba4d2ef))
* **api:** restore $transaction atomicity, dedupe resolverBucket ([68e888d](https://github.com/Juargo/MoneyDiary/commit/68e888d111b8438b3ea134661edbd08551d3a2a5))
* **api:** retype persistence chain to TransaccionAPersistir (US-057 PR2-atomic-A) ([75fda80](https://github.com/Juargo/MoneyDiary/commit/75fda805eee9321142d63f5892c4ba9e767b7986))
* **api:** table-driven semáforo bands with exported BANDAS_SEMAFORO (US-049 PR1, 1/7) ([caa440e](https://github.com/Juargo/MoneyDiary/commit/caa440eb5f863e3c290f0860c482101aac1ef95e))


### Documentation

* **openspec:** track us-045 SDD artifacts, scope PR-A boundary in design ([7f75176](https://github.com/Juargo/MoneyDiary/commit/7f75176b8a122284e0bfd1c9e6c384160dcb5779))
* **us-049:** correct ledger counts and name the SEM-03 exception in D-11 tests ([2a0ace6](https://github.com/Juargo/MoneyDiary/commit/2a0ace68373d9f6b892fa8d6ef90313478ce8989))

## [0.3.0](https://github.com/Juargo/MoneyDiary/compare/api-v0.2.0...api-v0.3.0) (2026-08-15)


### Features

* **api-client:** regenerate contract with googleVinculado ([7799ee5](https://github.com/Juargo/MoneyDiary/commit/7799ee546d6a0dbf2ea3da35018edd62b82f7139))
* **api:** add ActualizarCategoriaUseCase (CAT038-03) ([bf6bbeb](https://github.com/Juargo/MoneyDiary/commit/bf6bbebdfd3bdcd2ccfe215cbfab6116e0831879))
* **api:** add ActualizarPatronUseCase (CAT038-05) ([adf6326](https://github.com/Juargo/MoneyDiary/commit/adf6326f473461625c6ec7c9bd1e0c316d998863))
* **api:** add ActualizarPerfilUseCase for profile write (Phase 3) ([1a2e118](https://github.com/Juargo/MoneyDiary/commit/1a2e1183ae53f41fd4e483f3456fc2825e4bcc7d))
* **api:** add buscarPorId to IIdentidadGoogleRepository ([9b3f5ab](https://github.com/Juargo/MoneyDiary/commit/9b3f5ab4aeea699393cccc5015b18f4870207b75))
* **api:** add CambiarPasswordUseCase (Phase 12) ([86d4361](https://github.com/Juargo/MoneyDiary/commit/86d4361caea4c4d1a3effc82f2578605b55245f7))
* **api:** add catalog DTO mappers and shared error schema (US-038) ([b02e143](https://github.com/Juargo/MoneyDiary/commit/b02e143d0fcd6efd699b0adff4e97b72255f708d))
* **api:** add catalog error family and repository ports (CAT038) ([cf7ba1d](https://github.com/Juargo/MoneyDiary/commit/cf7ba1db190adfaf4171da0c7ce2d853d983a26c))
* **api:** add categorias/patrones routers + catalog composition (US-038) ([a6e81cb](https://github.com/Juargo/MoneyDiary/commit/a6e81cb8406655599582e1f2329b40a944eb4a77))
* **api:** add categorias/patrones Zod transport schemas (US-038) ([f202b57](https://github.com/Juargo/MoneyDiary/commit/f202b57ac71e51d30054cbd775a3c3ca0c9e9248))
* **api:** add CrearCategoriaUseCase (CAT038-01) ([0319f52](https://github.com/Juargo/MoneyDiary/commit/0319f5241210452824f6898b0fc8ab4e5193cef5))
* **api:** add CrearPatronUseCase (CAT038-05/06) ([b55f63a](https://github.com/Juargo/MoneyDiary/commit/b55f63a6ced919391a392add24d97b67dada8688))
* **api:** add desvincularGoogleRequestSchema ([7a7e93d](https://github.com/Juargo/MoneyDiary/commit/7a7e93d039ff4a6562550c9f00bf8ea071c753d4))
* **api:** add desvincularGoogleSub to IIdentidadGoogleRepository ([4d7631b](https://github.com/Juargo/MoneyDiary/commit/4d7631b097b81835f166d71c196c412669712cf4))
* **api:** add DesvincularGoogleUseCase ([ffff12e](https://github.com/Juargo/MoneyDiary/commit/ffff12e4d77893a410006f30540b702ba78575c3))
* **api:** add domain errors for the Google link flow ([a23ea98](https://github.com/Juargo/MoneyDiary/commit/a23ea98add0fdfd04b0bab1499fad46140d08791))
* **api:** add EliminarCategoriaUseCase (CAT038-04) ([7efe0ab](https://github.com/Juargo/MoneyDiary/commit/7efe0abf74277f20ffd9900e45e112770fb49863))
* **api:** add EliminarPatronUseCase (CAT038-05/07) ([da55a40](https://github.com/Juargo/MoneyDiary/commit/da55a4068742a891c33bd14a80f14dc5192ab1de))
* **api:** add foldCategoria — folds by nombre, not by legacy id map ([229be80](https://github.com/Juargo/MoneyDiary/commit/229be80d827782414e4f098a70337d4872065130))
* **api:** add googleVinculado to authMeResponseSchema ([00c7ed0](https://github.com/Juargo/MoneyDiary/commit/00c7ed02e0bbd96a127a53bf756aa433e0841005))
* **api:** add IniciarVinculacionGoogleUseCase for the link initiation flow ([288cfd2](https://github.com/Juargo/MoneyDiary/commit/288cfd26bd0add17d6dc72d50e478384c7c9983c))
* **api:** add ListarCatalogoUseCase (CAT038-02) ([4f9955f](https://github.com/Juargo/MoneyDiary/commit/4f9955ff2be19ea8bcfe14bb5d19f886b96c445b))
* **api:** add LOG_LEVEL env knob wired to the Pino singleton ([0d0145f](https://github.com/Juargo/MoneyDiary/commit/0d0145f9eb82295e71d123dec3649e233577c83f))
* **api:** add OpenAPI operation for POST /api/perfil/google/desvincular ([b2ef0e1](https://github.com/Juargo/MoneyDiary/commit/b2ef0e1b5474013e3305a1e7741781b2582fbcbe))
* **api:** add Password value object and PasswordInvalidaError (Phase 9) ([6c02cb8](https://github.com/Juargo/MoneyDiary/commit/6c02cb8ce3d7791e677ce55cbed580263525d734))
* **api:** add PATCH /api/perfil/password route (Phase 13) ([0a020c8](https://github.com/Juargo/MoneyDiary/commit/0a020c8043527f136b8f3a7c1bc053326046e583))
* **api:** add per-user catalog template module and copy hook (us-037) ([3a8768a](https://github.com/Juargo/MoneyDiary/commit/3a8768a07b60e20e005f3a9a3ce01555386fb25b))
* **api:** add perfil HTTP error translator, schemas, and nombre on /auth/me ([b844db2](https://github.com/Juargo/MoneyDiary/commit/b844db23d7b9c314947c4582ae1edadfc5191aba))
* **api:** add POST /api/perfil/google/vincular with the split activation gate ([14285f4](https://github.com/Juargo/MoneyDiary/commit/14285f4e257fcb1c38231984b736e8b6ae7477f6))
* **api:** add PrismaCategoriaRepository adapter (US-038) ([854ba23](https://github.com/Juargo/MoneyDiary/commit/854ba23db066ff34b35e1226cdccb413026968ce))
* **api:** add PrismaPatronRepository adapter (US-038) ([830ab88](https://github.com/Juargo/MoneyDiary/commit/830ab88534499939ce130e46d3ba1e6ca92d0f8d))
* **api:** add registrarPerfilGoogleDesvincular route ([3e7d83c](https://github.com/Juargo/MoneyDiary/commit/3e7d83c6b20b2732a8f82afe18bf54ac703dd40f))
* **api:** add session revocation and password-write ports (Phase 10) ([06ad333](https://github.com/Juargo/MoneyDiary/commit/06ad3337350b3b4757215484800bff6e790515f0))
* **api:** add shared aCatalogoHttpError translator (US-038) ([31657ab](https://github.com/Juargo/MoneyDiary/commit/31657ab631e0a2b5d9fe77de0fcc41ca7524f946))
* **api:** add transaccionesCount to category listing (CAT039-01) ([9c9fc73](https://github.com/Juargo/MoneyDiary/commit/9c9fc73120064dc0259418ce3dafb1a863acba5b))
* **api:** add US-040 profile domain errors (Phase 0-1) ([032e714](https://github.com/Juargo/MoneyDiary/commit/032e714faf14adc8334d060c6d36efb31b8d4a37))
* **api:** add VincularGoogleUseCase for the callback-side link resolution ([bc6d2ea](https://github.com/Juargo/MoneyDiary/commit/bc6d2ea5d532741a5c825ff0b42adb608b0896c3))
* **api:** add VinculoRequierePasswordError domain error ([25fe6d1](https://github.com/Juargo/MoneyDiary/commit/25fe6d12c71a99f35f2083a757ec6623486c313e))
* **api:** add Zod schemas for POST /api/perfil/google/vincular ([3dc5138](https://github.com/Juargo/MoneyDiary/commit/3dc51380b34b04357bdc49ca000fa39b250f70a8))
* **api:** append the OpenAPI contract for POST /api/perfil/google/vincular ([7793858](https://github.com/Juargo/MoneyDiary/commit/779385835e9ba41d10f72d7cb1b311d67df961f2))
* **api:** branch the OIDC callback into login and explicit-link modes ([4fde44e](https://github.com/Juargo/MoneyDiary/commit/4fde44ee75a4904ca3db0c803e4ea69ec72ed026))
* **api:** carry a signed link-intent in md_oauth for the explicit link flow ([2b27fb6](https://github.com/Juargo/MoneyDiary/commit/2b27fb6e3e738335260419c0ebedf4e8506e4381))
* **api:** catalog CRUD — application slice (esDemo + errors + ports + use cases) ([9dbb10c](https://github.com/Juargo/MoneyDiary/commit/9dbb10c83e95691dbd9e1247a9dd481cb14a9e45))
* **api:** catalog CRUD — infrastructure slice (adapters + routers + contract + integration) ([d889b49](https://github.com/Juargo/MoneyDiary/commit/d889b49bb73c34b621c80cbf3a64c5e671aff70b))
* **api:** catalog CRUD API — per-user categories and patterns (US-038) ([e9b272b](https://github.com/Juargo/MoneyDiary/commit/e9b272ba3f15cd9a82676c4908d9572a0e255965))
* **api:** categorization write path resolves categories per-user ([7d64562](https://github.com/Juargo/MoneyDiary/commit/7d645626fabaeaa699fba753776bac60d0295110))
* **api:** copy the catalog template on demo user creation ([5897428](https://github.com/Juargo/MoneyDiary/commit/5897428b3f247556e233aee951ba15b048aa3271))
* **api:** debug step logging across the ingesta pipeline (debug-logging slice B) ([4c7bb9a](https://github.com/Juargo/MoneyDiary/commit/4c7bb9a4186c5b7b3dfcc362a2f91fb3576d7dda))
* **api:** delete a category even when it's in use (US-039) ([d899642](https://github.com/Juargo/MoneyDiary/commit/d899642b6428f81b8090c13fe9e74c98b4ff8eeb))
* **api:** delete owned catalog rows in demo cleanup ([466a11e](https://github.com/Juargo/MoneyDiary/commit/466a11eac056418c06a422975b4eca913d380ec5))
* **api:** delete succeeds on in-use categories, remove sentinel (CAT038-04) ([8b28256](https://github.com/Juargo/MoneyDiary/commit/8b2825639b18a93bc7e654ba72bc5032a7adb949))
* **api:** derive a purpose-separated link-intent HKDF key ([c069c24](https://github.com/Juargo/MoneyDiary/commit/c069c2485b9cc5d01623236fe638ea8dae1c3300))
* **api:** editar perfil — identity read + nombre/email write (US-040, PR 1/2) ([528b2d8](https://github.com/Juargo/MoneyDiary/commit/528b2d86983ca8d7d0212255aad2b8b1ad16595a))
* **api:** editar perfil — password change + session revocation (US-040, PR 2/2, FINAL) ([463a7bd](https://github.com/Juargo/MoneyDiary/commit/463a7bdb7a0888e98a6e85e77ab4741434a3db3e))
* **api:** explicit Google account linking (US-041, PR 2/3) ([6f62283](https://github.com/Juargo/MoneyDiary/commit/6f62283049308e3ea75699ae163ded820545548a))
* **api:** explicit Google account linking and unlinking (US-041) ([a06f4a7](https://github.com/Juargo/MoneyDiary/commit/a06f4a762af4f66de04da50942371670e16dbda3))
* **api:** expose googleVinculado on the identity read ([6225bd7](https://github.com/Juargo/MoneyDiary/commit/6225bd734fb1f86f16744737efa2ffe54d6b2561))
* **api:** inject ILogger into the 6 auth use cases with debug step logging ([340af1f](https://github.com/Juargo/MoneyDiary/commit/340af1ffa4da4e335bfb415b8fe432bc936e547b))
* **api:** instrument the Google OAuth route with debug step logging ([28bf78f](https://github.com/Juargo/MoneyDiary/commit/28bf78f5900bcc667c153b0cdb689a3ca59faca8))
* **api:** instrument the ingesta pipeline with debug step logging ([8b10afe](https://github.com/Juargo/MoneyDiary/commit/8b10afe93256cc0bbacc85ae021af6680a97dacf))
* **api:** instrument the resumen/lectura use cases with debug logging ([bb504f6](https://github.com/Juargo/MoneyDiary/commit/bb504f65011b0972412f6216ad9466c4c9c72fb5))
* **api:** instrument the resumen/lectura use cases with debug logging (ADR-033) ([9afdcac](https://github.com/Juargo/MoneyDiary/commit/9afdcacc00c2b2467b297c16099ff29095554e48))
* **api:** LOG_LEVEL knob + debug step logging across the auth flow (debug-logging slice A) ([0e7410d](https://github.com/Juargo/MoneyDiary/commit/0e7410d6f991ddfd9bf8063eb6cfbf632ca1a004))
* **api:** make catalog ownership per-user (US-037 seam 1) ([e7c0eab](https://github.com/Juargo/MoneyDiary/commit/e7c0eabf45d4cbbefcae3152b931b03c61aeb95f))
* **api:** mount the link route with the split activation gate in app.ts ([8592898](https://github.com/Juargo/MoneyDiary/commit/8592898affa602951754a3d8f2291420515dfebe))
* **api:** mount unlink route unconditionally in app.ts ([f853871](https://github.com/Juargo/MoneyDiary/commit/f8538710974078ee3b58c0c381161587156603dc))
* **api:** per-user catalog ownership — schema + migration (US-037 PR 1/7) ([2605ee7](https://github.com/Juargo/MoneyDiary/commit/2605ee707da71bf34ce7fa71402fdfb4b1ac7552))
* **api:** per-user catalog template module and copy hook (us-037) ([1d980e3](https://github.com/Juargo/MoneyDiary/commit/1d980e325f4dfdf47559e20d4ac309b57e61308a))
* **api:** per-user classification catalog (US-037) ([4d4cc4c](https://github.com/Juargo/MoneyDiary/commit/4d4cc4cbc4e85d9464d52b3f955321c0fceb00bc))
* **api:** profile editing API — nombre, email and password (US-040) ([54a2462](https://github.com/Juargo/MoneyDiary/commit/54a2462242ded6c2f18f3186a59e74cca1f45d1a))
* **api:** profile write invariant — port + repository (Phase 2) ([c1b0f16](https://github.com/Juargo/MoneyDiary/commit/c1b0f1619b6ab04b36ce50fbb148492858fa3236))
* **api:** reclassification write path resolves and persists the caller's own categoria ([479a762](https://github.com/Juargo/MoneyDiary/commit/479a7628fa45561af02859d5b8fa7ae1df56e854))
* **api:** register PATCH /api/perfil in the OpenAPI contract (Phase 6) ([a7b272b](https://github.com/Juargo/MoneyDiary/commit/a7b272b0e55d92f19bc62b04a824b5d43ad70349))
* **api:** register PATCH /api/perfil route (Phase 4 complete) ([c095561](https://github.com/Juargo/MoneyDiary/commit/c0955613177b9aed11141fd0b94904cdd6b186c1))
* **api:** register PATCH /api/perfil/password in the OpenAPI contract (Phase 14) ([a24b4ee](https://github.com/Juargo/MoneyDiary/commit/a24b4ee2d67eb3574728ea6cda84b99c5cb4e1ec))
* **api:** register the 4 catalog paths in openapi-document.ts (US-038) ([89412d9](https://github.com/Juargo/MoneyDiary/commit/89412d93fe2c58e940f25d0189be3a4b3ecfac6b))
* **api:** seed + demo creation + cleanup chain (US-037 seam 3) ([00544e4](https://github.com/Juargo/MoneyDiary/commit/00544e4c0b6abf4e0ab43b7b47a1f9db96be9770))
* **api:** stamp seed catalog rows with the bootstrap userId ([d2199bf](https://github.com/Juargo/MoneyDiary/commit/d2199bf4ffb4d31ce4d7d0cd7f49e3560a9711cf))
* **api:** surface the session tokenHash through req.sessionTokenHash (Phase 11) ([4126d1e](https://github.com/Juargo/MoneyDiary/commit/4126d1eaa9d2e721984105867bab0ec99f44a65f))
* **api:** thread esDemo through session validation (CAT038-08) ([6f0733b](https://github.com/Juargo/MoneyDiary/commit/6f0733b93dd6d3d604a9616fc340541e275a07ad))
* **api:** thread googleVinculado through auth.me and perfil routes ([4a0a9ac](https://github.com/Juargo/MoneyDiary/commit/4a0a9ac3002603cf4f78224418d65a2ccf1e8e6e))
* **api:** unlink Google identity (US-041, PR 3/3 FINAL) ([08a4529](https://github.com/Juargo/MoneyDiary/commit/08a4529b52206efe15f4341939275f101e75c8c1))
* **api:** us-037 read paths — foldCategoria replaces foldCategoriaId (5/7) ([0de5c65](https://github.com/Juargo/MoneyDiary/commit/0de5c65e6d514cae8a80e0c38204ad791b0093cd))
* **api:** us-037 write paths — per-user categorization + reclassification (4/7) ([06543f2](https://github.com/Juargo/MoneyDiary/commit/06543f22109e6a99bc7c624f2bc10e205be8f990))
* **api:** widen aPerfilHttpError to DesvincularGoogleError ([cd41cfc](https://github.com/Juargo/MoneyDiary/commit/cd41cfc34587fbbe388cb2198e06f4791d972443))
* **api:** wire DesvincularGoogleUseCase into PerfilGraph ([af3041d](https://github.com/Juargo/MoneyDiary/commit/af3041d52d3dcef1f841cdcba50fdc18645db2c5))
* **api:** wire PATCH /api/perfil into composition root (Phase 5 complete) ([62c6d20](https://github.com/Juargo/MoneyDiary/commit/62c6d2039497aa8fcf4870ea611731400cb48d29))
* **api:** wire the catalog graph into the composition root (US-038) ([f787ee5](https://github.com/Juargo/MoneyDiary/commit/f787ee5c6a28ab4cb223707eb62c7b67e67a0604))
* **api:** wire the link use cases into crearAuthGoogle and the container ([e6b2397](https://github.com/Juargo/MoneyDiary/commit/e6b2397d9d5893311c9be3c8bc8a4741192d1423))
* link state on the identity read (US-041 PR 1/3) ([5de2aed](https://github.com/Juargo/MoneyDiary/commit/5de2aede1849169920239187c1db56b8bea37849))


### Bug Fixes

* **api:** classification tie-break resolves by pattern text, not surrogate id ([1f7f80b](https://github.com/Juargo/MoneyDiary/commit/1f7f80b4c7a9ddde9d6d821c308b6753f4cf9f98))
* **api:** recognize the real driver-adapter P2002 shape (Phase 7.1) ([b042afa](https://github.com/Juargo/MoneyDiary/commit/b042afadb1a3158e6778b1337c4b5d8cbd3f7a2c))
* **api:** regen env.example and drop dead ok flag from auth debug log ([8b0b339](https://github.com/Juargo/MoneyDiary/commit/8b0b339e96ad4d37404d8c39e60db76894261bf1))
* **api:** resolve movimientos/detalle-bucket categoria via foldCategoria ([f7ce3a8](https://github.com/Juargo/MoneyDiary/commit/f7ce3a8dd45ec9b03b56b6e36c395f423b95b971))
* **api:** restore SIGINT/SIGTERM handler in us037 rehearsal script ([5134339](https://github.com/Juargo/MoneyDiary/commit/5134339c4affb79a75762ddca64503ba517e1a35))
* **api:** rollback pattern deletes when a category delete is refused ([4ad515f](https://github.com/Juargo/MoneyDiary/commit/4ad515f6c00810ea3ce287aaf1528b04a7e713fc))
* **api:** sanitize LOG_LEVEL before Pino init to restore Zod fail-fast ([4c081a7](https://github.com/Juargo/MoneyDiary/commit/4c081a7a39a457446be4ce53ab8ffe454ecd554a))
* **api:** scope backfill pattern-catalog read to bootstrap user ([84429a9](https://github.com/Juargo/MoneyDiary/commit/84429a96d82fdb55a28210a11875abc19c64fe85))
* **backfill:** scope legacy category backfill to the bootstrap user (D-10) ([128da7d](https://github.com/Juargo/MoneyDiary/commit/128da7d0ddd8ba5dcf21615eb925617be05c7df1))


### Refactors

* **api:** delete foldCategoriaId and its reverse id map (D-09) ([44e07c2](https://github.com/Juargo/MoneyDiary/commit/44e07c2228a6d6b2797f7640bc71fa00414c2b63))
* **api:** drop NombrePerfilInvalidoError.rawValue - dead code (INFO item) ([d8e627a](https://github.com/Juargo/MoneyDiary/commit/d8e627a651df4a01a29a7edf7aeb5b9273594c69))
* **api:** rename ICategoriaRepository patch field bucketId to bucket ([b7a8211](https://github.com/Juargo/MoneyDiary/commit/b7a82110547e1b394c2b1fb5dde6561370f0ee4f))
* **api:** US-038 PR1/3 — domain widening for ADR-037 (enum retirement) ([97202f6](https://github.com/Juargo/MoneyDiary/commit/97202f69a42dd5e17f2a8f1d8460d110b95e3a22))
* **application:** widen application layer for ADR-037 category identity ([db0d9b6](https://github.com/Juargo/MoneyDiary/commit/db0d9b6520ecdb1ac66f0ecb2eb253a3e7320a5f))
* **domain:** retire Categoria enum, nest categoria on PatronClasificacion ([05fa6a4](https://github.com/Juargo/MoneyDiary/commit/05fa6a4d1a6bf0587a915d350a0cb4ce03e18d8e))
* **http:** retire the enum gate on PATCH /transacciones/:id/categoria ([e57edd1](https://github.com/Juargo/MoneyDiary/commit/e57edd1a45ceaf1a8bd68b4e9bc06343f66da1cd))
* **persistence:** widen catalog persistence layer for ADR-037 ([73a0745](https://github.com/Juargo/MoneyDiary/commit/73a07450d81b69e40acb7327b92c374f3ecc6207))
* **scripts:** widen backfill + seed scripts for ADR-037 ([05fba81](https://github.com/Juargo/MoneyDiary/commit/05fba81b6595e42cc11c71118c27581e56bd3306))


### Documentation

* **api:** fix crear-perfil.spec.ts's overstated wiring claim (INFO item) ([97b5190](https://github.com/Juargo/MoneyDiary/commit/97b5190d38265cad1f2ffe05757065493bd62cd8))
* **api:** fix misplaced docblock in app.auth.spec.ts (US-041 insertion) ([e031204](https://github.com/Juargo/MoneyDiary/commit/e031204b4bbe2a0e8344a87649bc10a318f14ed3))
* **api:** retire stale Categoria enum reference from PATCH categoria contract ([6a79bdd](https://github.com/Juargo/MoneyDiary/commit/6a79bdd230ab7bedf055ff70476bff067fdf039e))

## [0.2.0](https://github.com/Juargo/MoneyDiary/compare/api-v0.1.0...api-v0.2.0) (2026-08-10)


### ⚠ BREAKING CHANGES

* **api:** cutover a Express — eliminar NestJS (ADR-028 Slice 8c)

### Features

* **api,web:** ingestas history as a full audit trail (US-004) ([27cc985](https://github.com/Juargo/MoneyDiary/commit/27cc98542b28147a65f10634b9e19f76ab8d3819))
* **api,web:** US-004 historial completo — registra fallos tempranos (supersede [#194](https://github.com/Juargo/MoneyDiary/issues/194)) ([d6ff27a](https://github.com/Juargo/MoneyDiary/commit/d6ff27a46d248d4d8c8df0ad9c5c45b7e47485b0))
* **api:** .env.example derivado del schema + check de CI (ADR-029, Slice 6) ([28e2f32](https://github.com/Juargo/MoneyDiary/commit/28e2f32e5cd9ea6985cf3b5ba00ec29fa21bf7c7))
* **api:** add /version OpenAPI schema and document builder ([2fff46e](https://github.com/Juargo/MoneyDiary/commit/2fff46efcb639d997aca49645d435c604f2736d8))
* **api:** add allowlist CORS and expose /version cross-origin ([b610dd8](https://github.com/Juargo/MoneyDiary/commit/b610dd810d96e785f1b458c184cf6f86dc94d4e3))
* **api:** add construirClaveDuplicado natural-key function (US-005) ([b1aef0b](https://github.com/Juargo/MoneyDiary/commit/b1aef0b0a94673f35d18c29a499dd3428c326397))
* **api:** add DAST login-token extraction helper for CI (ADR-021) ([7b17233](https://github.com/Juargo/MoneyDiary/commit/7b172337bcb9b0ebca7e5a92518593452c1a7361))
* **api:** add DetectarDuplicadosUseCase + ITransaccionExistenteReader port (US-005) ([05d9994](https://github.com/Juargo/MoneyDiary/commit/05d999454606571b5b25d662c8a63f961a78b0cf))
* **api:** add GET /api/resumen OpenAPI schema ([17bc9fd](https://github.com/Juargo/MoneyDiary/commit/17bc9fd7d61417a1f2382af75d1d3eee545adb42))
* **api:** add OpenAPI contract for DELETE /api/ingestas/:id ([17aff4c](https://github.com/Juargo/MoneyDiary/commit/17aff4ca50b153cfa47433dc9ee38c55d9b71a26))
* **api:** add OpenAPI contract for GET /api/auth/demo ([a091759](https://github.com/Juargo/MoneyDiary/commit/a091759904c57e4fc12f1ad8eca9e5e650cda8ba))
* **api:** add OpenAPI contract for GET /api/auth/me ([36adc91](https://github.com/Juargo/MoneyDiary/commit/36adc91593eed308deb32ba95d17364139ff2536))
* **api:** add OpenAPI contract for GET /api/buckets/:bucket ([5411ef7](https://github.com/Juargo/MoneyDiary/commit/5411ef7d1271cf62b24f7dad4f8697a903550f22))
* **api:** add OpenAPI contract for GET /api/ingestas ([e55e749](https://github.com/Juargo/MoneyDiary/commit/e55e74942bf9ff177379b42c91d48a68db9bf2fd))
* **api:** add OpenAPI contract for GET /api/movimientos ([6a08780](https://github.com/Juargo/MoneyDiary/commit/6a087801babafbf702fcee2418fb864c9fe98080))
* **api:** add OpenAPI contract for GET /api/resumen/anual ([aa228c5](https://github.com/Juargo/MoneyDiary/commit/aa228c594d7095daca8a374f4ddb832df0bd2014))
* **api:** add OpenAPI contract for PATCH /api/transacciones/:id/categoria ([6d0b1ab](https://github.com/Juargo/MoneyDiary/commit/6d0b1ab900e5e6b25523626e15b7807d03156758))
* **api:** add OpenAPI contract for POST /api/auth/login and logout ([922bc46](https://github.com/Juargo/MoneyDiary/commit/922bc46cafba8b21c3fd513feee198872e33bec5))
* **api:** add OpenAPI contract for POST /api/ingestas ([8699eb8](https://github.com/Juargo/MoneyDiary/commit/8699eb8267933b411cb381071fb7d7e7bf6728da))
* **api:** add OpenAPI contract for POST /api/ingestas/preview ([ff8d96d](https://github.com/Juargo/MoneyDiary/commit/ff8d96d8028ba649908dd2159f0c0b8583360331))
* **api:** add openapi.json emit script and commit generated contract ([3c8557f](https://github.com/Juargo/MoneyDiary/commit/3c8557fdfe961ab6b62c03b7888886a9cc86c49d))
* **api:** add PreviewIngestaDto for BigInt-safe preview HTTP contract ([91c3f31](https://github.com/Juargo/MoneyDiary/commit/91c3f316e0b3ac59836ad121822f5519eb0113f3))
* **api:** add PreviewIngestaUseCase for US-003 preview seam ([c337913](https://github.com/Juargo/MoneyDiary/commit/c3379130764ef5f6b6be333598326d94123bb32d))
* **api:** add PrismaRegistrarIngestaFallidaRepository (US-004) ([5da1ecd](https://github.com/Juargo/MoneyDiary/commit/5da1ecd280b68e38dbe31154fe0682c8030a0e7f))
* **api:** add PrismaTransaccionExistenteReader (US-005) ([583a021](https://github.com/Juargo/MoneyDiary/commit/583a0210ae04719183b83d5ab0afe4cb00506a7f))
* **api:** add typed fail-fast env validation foundation (ADR-029) ([81e3362](https://github.com/Juargo/MoneyDiary/commit/81e336271f114d317be6889c235b88740a261d4d))
* **api:** add zod-openapi dependency and deterministic key sorter ([2d3c699](https://github.com/Juargo/MoneyDiary/commit/2d3c69992e0156a43473bfcfb78d2fad00103e4e))
* **api:** ambientes (dev/test/prod) + validación de entorno con Zod (ADR-029) ([217e4d7](https://github.com/Juargo/MoneyDiary/commit/217e4d75664796ec2965c661dcb24434c89a793f))
* **api:** collapse Ingesta write port and add failure-registration port ([6c04df4](https://github.com/Juargo/MoneyDiary/commit/6c04df47eb5e245d0e17bd4a5ca2ad6e038a29f5))
* **api:** cutover a Express — eliminar NestJS (ADR-028 Slice 8c) ([bfbf8ff](https://github.com/Juargo/MoneyDiary/commit/bfbf8ff5f2ab1f80c6b09ae6bd97d0563fca3b90))
* **api:** derive .env.example emitter from EnvObjectSchema (ADR-029) ([749c0f5](https://github.com/Juargo/MoneyDiary/commit/749c0f5adb71eeb8747313d660543a79dbe79e48))
* **api:** domain error + ports + use cases for eliminar/listar ingesta ([62c3ecd](https://github.com/Juargo/MoneyDiary/commit/62c3ecd0b603859fc044dd73dc871fe1c99eeb50))
* **api:** encrypt Account.numeroCuenta at rest + HMAC blind index (US-035 slice 2) ([0e6bb45](https://github.com/Juargo/MoneyDiary/commit/0e6bb454a0adf502794c1c599137f8b3e9c423aa))
* **api:** encrypt Account.numeroCuenta at rest with HMAC blind index (US-035 slice 2) ([4b5947b](https://github.com/Juargo/MoneyDiary/commit/4b5947b81400e2c5d7a8978bf86ff147e0d7ea3c))
* **api:** encrypt Transaccion.descripcion at rest (AES-256-GCM, ADR-013) ([b32c646](https://github.com/Juargo/MoneyDiary/commit/b32c646e5ecf0d96e47cd5cc61f73c368be63bbb))
* **api:** encrypt Transaccion.descripcion at rest (AES-256-GCM, ADR-013) ([5034df2](https://github.com/Juargo/MoneyDiary/commit/5034df20a59bc233519e0333b8d3a06d36efd210))
* **api:** encrypt User.email at rest + HMAC blind index (US-035 slice 1) ([bb216b0](https://github.com/Juargo/MoneyDiary/commit/bb216b045686c38b4aac5b0f581de605c060836e))
* **api:** encrypt User.email at rest with HMAC blind index (US-035 slice 1) ([f52d88c](https://github.com/Juargo/MoneyDiary/commit/f52d88c5abbeaad26863abd965a95002542f59e3))
* **api:** enrich ingestas history read model for US-004 ([6438b76](https://github.com/Juargo/MoneyDiary/commit/6438b76a5305c9e4607e229db83ad822d42ec334))
* **api:** expose deployed build via public GET /version ([514d82d](https://github.com/Juargo/MoneyDiary/commit/514d82d97dcd9360750f4b0178742397a8399960))
* **api:** expose deployed build via public GET /version ([3965fcd](https://github.com/Juargo/MoneyDiary/commit/3965fcd4dca54243edece1a86ef385f78a40022f))
* **api:** expose duplicadosOmitidos on the ingesta response DTO (US-005) ([59582e3](https://github.com/Juargo/MoneyDiary/commit/59582e3a51e61aa4d96e8ad6f184a4aabe50f225))
* **api:** fundación de validación de entorno — loadEnv + Zod (ADR-029, Slice 0) ([d0599f1](https://github.com/Juargo/MoneyDiary/commit/d0599f167ccdcc2db33196973de877a016aba8cd))
* **api:** GET /api/resumen OpenAPI contract + boundary validation (openapi-contract-express Slice 1) ([57454bb](https://github.com/Juargo/MoneyDiary/commit/57454bb7cfbf0cc72fa42e1e920a38b29383bd7e))
* **api:** googleLoginMobileEnabled capability flag (slice B3) ([71498e6](https://github.com/Juargo/MoneyDiary/commit/71498e6fe00a2bcbda55bdf47759cc5ecf9704f0))
* **api:** migrar backend a Express — Slice 2: endpoint resumen (ADR-028) ([f7d1598](https://github.com/Juargo/MoneyDiary/commit/f7d159894e42f9104d40f31ae8e6ae6bf0281140))
* **api:** migrar backend a Express — Slice 3: endpoint buckets (ADR-028) ([4b323a9](https://github.com/Juargo/MoneyDiary/commit/4b323a9cbda5b17fe879be1c169b1a91a638cee7))
* **api:** migrar backend a Express — Slice 4: endpoint movimientos (ADR-028) ([01a469f](https://github.com/Juargo/MoneyDiary/commit/01a469f9405f2937849696eed80bda2b0373f5fd))
* **api:** migrar backend a Express — Slice 5: reclasificar categoria (ADR-028) ([a783780](https://github.com/Juargo/MoneyDiary/commit/a783780f08f5b67f3d6068bbc2fb4a90d8f2b7ac))
* **api:** migrar backend a Express — Slice 6: ingesta de cartolas (ADR-028) ([44c5172](https://github.com/Juargo/MoneyDiary/commit/44c5172d35f9fef7a471572e5834ddc8f9a16ee4))
* **api:** migrar backend a Express — Slice 7: auth (login/logout/me/demo) (ADR-028) ([d706829](https://github.com/Juargo/MoneyDiary/commit/d706829dd737a9800efb1def7556700bc04fe035))
* **api:** migrar backend a Express — Slices 0 y 1 (ADR-028) ([bf536ed](https://github.com/Juargo/MoneyDiary/commit/bf536edd61bf00fb9f30dcb81ec25f14529bd2cd))
* **api:** migrar backend a Express — Slices 0 y 1 (ADR-028) ([de7dc61](https://github.com/Juargo/MoneyDiary/commit/de7dc614bbbb76dfeec5f71959e8bfa8dfe65407))
* **api:** mobile Google id_token verifier port + adapter (slice A1) ([b37ed46](https://github.com/Juargo/MoneyDiary/commit/b37ed463a1d75f633402760d59f332a4f7ae03fc))
* **api:** mobile Google login env gate + composition seam (slice A2) ([ad075c8](https://github.com/Juargo/MoneyDiary/commit/ad075c875085f7c7e8fdac452dc401e35b80c0b4))
* **api:** OpenAPI contract for auth login/logout + transacciones PATCH (openapi-contract-express rollout 10.2b) ([cb2991b](https://github.com/Juargo/MoneyDiary/commit/cb2991bbdfcc2577f18b14c6f02948dc6ab06df6))
* **api:** OpenAPI contract for GET /auth/me + /auth/demo (openapi-contract-express rollout 10.2a) ([9b200f8](https://github.com/Juargo/MoneyDiary/commit/9b200f8c63b2f6a619f38b901a2452cd3cdc3ac2))
* **api:** OpenAPI contract for ingesta upload/preview/delete (openapi-contract-express rollout 10.2c) ([ea31242](https://github.com/Juargo/MoneyDiary/commit/ea31242754502360badaa42f1061ca54cb9aea61))
* **api:** OpenAPI contract for the 4 GET read endpoints (openapi-contract-express rollout 10.1) ([5f50c7f](https://github.com/Juargo/MoneyDiary/commit/5f50c7f474b14fa970f96ded21b94f21fa22837f))
* **api:** OpenAPI contract toolchain + GET /version schema (openapi-contract-express Slice 0) ([423a7e4](https://github.com/Juargo/MoneyDiary/commit/423a7e41d9cf2f7bbab400cf5820059d27ce416e))
* **api:** persist duplicadosOmitidos and add (accountId, fecha) index (US-005) ([ade399a](https://github.com/Juargo/MoneyDiary/commit/ade399aaf3c2e9368c8fbebb234114f06ac7fac2))
* **api:** POST /api/auth/google/token endpoint (slice B1) ([618f9c1](https://github.com/Juargo/MoneyDiary/commit/618f9c18c2fc5ae9e5e2bd30e005ca639c9775e3))
* **api:** prisma adapters for eliminar/listar ingesta ([c55c0cf](https://github.com/Juargo/MoneyDiary/commit/c55c0cf36244a3c85e06bde22ea06eb98df141c3))
* **api:** read x-fwd-sec-fetch-* in the demo anti-embed guard ([257d3d0](https://github.com/Juargo/MoneyDiary/commit/257d3d06b3997b494bc508037458cc86ef213300))
* **api:** register every terminal pipeline failure as a FALLIDA row ([b12e9e0](https://github.com/Juargo/MoneyDiary/commit/b12e9e07a76def78bea3d813c05f907653aed2f1))
* **api:** register GET /api/resumen in the OpenAPI document ([c683be0](https://github.com/Juargo/MoneyDiary/commit/c683be0a04feb625ef70c3a8fb51efe7aeb92bed))
* **api:** render.yaml NODE_ENV=production + ESLint domain/application env guard ([374bddd](https://github.com/Juargo/MoneyDiary/commit/374bddd5bcfc82bd9bd1d241467a8ffcf791ba64))
* **api:** restaurar la limpieza diaria de demos con node-cron (ADR-028) ([3dc0fca](https://github.com/Juargo/MoneyDiary/commit/3dc0fca08577d0f85e99b69b2f04064b6bff645a))
* **api:** structured logging with Pino (ADR-033) ([3eb645d](https://github.com/Juargo/MoneyDiary/commit/3eb645db2a1790273c56a55beebc1a08dbe42def))
* **api:** structured logging with Pino (ADR-033) ([af202db](https://github.com/Juargo/MoneyDiary/commit/af202db72210a056eaece9aa44249040becfcee0))
* **api:** supervised backfill to encrypt existing descripcion (ADR-013) ([7261772](https://github.com/Juargo/MoneyDiary/commit/7261772dfeab86685bc0bb66a2f83414d3251eb4))
* **api:** supervised idempotent backfill to encrypt existing descripcion (ADR-013) ([f552eeb](https://github.com/Juargo/MoneyDiary/commit/f552eebac8826e510c1213b6bf5c2b5eb64ba61b))
* **api:** thread duplicadosOmitidos through IIngestaRepository.commit (US-005) ([1066eed](https://github.com/Juargo/MoneyDiary/commit/1066eedc415b80e818b96f07e73775bf209f4ccb))
* **api:** US-003 Slice 1 — endpoint de vista previa (POST /api/ingestas/preview) ([f909321](https://github.com/Juargo/MoneyDiary/commit/f9093219d26596fc1fe8ef8ad9ab41e59f6dfb0e))
* **api:** US-005 duplicate detection — core domain + application (PR 1/3) ([1d7a947](https://github.com/Juargo/MoneyDiary/commit/1d7a947391e7ff810039d429e38d24a1b40a7c43))
* **api:** US-005 duplicate detection — infra, migration & pipeline wiring (PR 2/3) ([6ba2e4d](https://github.com/Juargo/MoneyDiary/commit/6ba2e4d86381b74ec384478cd3441d1cefd91ae2))
* **api:** US-018 eliminar ingesta — Slice 1 (backend DELETE+GET /api/ingestas) ([51f8d90](https://github.com/Juargo/MoneyDiary/commit/51f8d90b29a9ea7d1cf3b2df2ba7680d3c156803))
* **api:** validate periodo transport shape at GET /api/resumen ([b19207d](https://github.com/Juargo/MoneyDiary/commit/b19207d5e2eecba542ffb849429de991900cc9a9))
* **api:** widen GET /api/ingestas to include FALLIDA rows (US-004) ([422f593](https://github.com/Juargo/MoneyDiary/commit/422f593c94de3e3f537c3436efd666c11c10939a))
* **api:** widen Ingesta schema for full upload history (US-004) ([a05393a](https://github.com/Juargo/MoneyDiary/commit/a05393ab8ba41e18172c0c91aaa122f0b1f04bd2))
* **api:** wire dedupe detection into the composition root (US-005) ([950af6b](https://github.com/Juargo/MoneyDiary/commit/950af6bdfbf2926707ec8a302d09a35bb8c240f4))
* **api:** wire DetectarDuplicadosUseCase into ProcessIngestaUseCase (US-005) ([9c46b47](https://github.com/Juargo/MoneyDiary/commit/9c46b4716587ff111179ed7f560ce4ca1f9fdd60))
* **api:** wire GET+DELETE /api/ingestas routes and composition ([114a1bd](https://github.com/Juargo/MoneyDiary/commit/114a1bde5bc2a6408d1afd779ca6c1741ca984d1))
* **api:** wire POST /api/ingestas/preview endpoint ([3c52ba1](https://github.com/Juargo/MoneyDiary/commit/3c52ba14e508347d6e0789551bb90fc1a1563117))
* **api:** wire the failure-registration writer into the ingesta graph ([142378b](https://github.com/Juargo/MoneyDiary/commit/142378b48e111e9da8c10b41f645e87958a103f8))
* **auth:** add boot-time Google activation drift guard (C2.6a) ([435592f](https://github.com/Juargo/MoneyDiary/commit/435592f12fd562704c7df3b5a8e816a6f03b2f73))
* **auth:** add crearAuthGoogle composition and container.googleAuth seam ([d4852e0](https://github.com/Juargo/MoneyDiary/commit/d4852e0fb5c2a94aaf65d0dfee978faa520eb53f))
* **auth:** add GET /api/auth/capabilities (AC-10) ([a732796](https://github.com/Juargo/MoneyDiary/commit/a7327962a685e3549c66fdd0e19e76268f88cf61))
* **auth:** add GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI to env schema ([93ae0b5](https://github.com/Juargo/MoneyDiary/commit/93ae0b5cb634c980f6484e388cff5ede61be8104))
* **auth:** add IIdentidadGoogleRepository port ([28ff25a](https://github.com/Juargo/MoneyDiary/commit/28ff25a9257cbbf14f9fd038f99fb2ab9dd14a50))
* **auth:** add IIniciadorLoginExterno/IVerificadorIdentidadExterna ports ([2a7bce9](https://github.com/Juargo/MoneyDiary/commit/2a7bce94d54e1541fa4cf372f5b55605bb84643a))
* **auth:** add IVerificadorIdTokenExterno port for mobile id_token verification ([f83f802](https://github.com/Juargo/MoneyDiary/commit/f83f8028b607073e8fc6684d3fe6284766a52336))
* **auth:** add LoginConGoogleFallidoError domain error ([4f2a69c](https://github.com/Juargo/MoneyDiary/commit/4f2a69c8819d4cd4a49f202a3b182d16202b5271))
* **auth:** add LoginConGoogleUseCase (find-only identity resolution) ([9256f9c](https://github.com/Juargo/MoneyDiary/commit/9256f9c4727fd845104c489cf52845c842f63277))
* **auth:** add md_oauth transient state cookie (design §3) ([25a450f](https://github.com/Juargo/MoneyDiary/commit/25a450fb4ea1c22c5f8bdb663d1590abece2a5c8))
* **auth:** add OpenIdClientGoogleAdapter for Google OIDC exchange ([bfccd88](https://github.com/Juargo/MoneyDiary/commit/bfccd88e38243bbdd0832cf1d6b4e95ad75dea09))
* **auth:** add PrismaIdentidadGoogleRepository ([04ad442](https://github.com/Juargo/MoneyDiary/commit/04ad442ea2cae7cbb5501887d5f9accdb5ea265c))
* **auth:** add User.googleSub column (additive migration) ([b39f3b0](https://github.com/Juargo/MoneyDiary/commit/b39f3b09959f58c777557f08220bda3fc794b9da))
* **auth:** google login activation seam + capabilities endpoint (slice C1) ([2995718](https://github.com/Juargo/MoneyDiary/commit/2995718fe6144038bf9334b1a5b3db386858fccc))
* **auth:** google login application core (ADR-034/035, slice A) ([24d8606](https://github.com/Juargo/MoneyDiary/commit/24d8606fb1f3c9b2ba1df33774254d213ba8d6fb))
* **auth:** google login infrastructure adapters + env (slice B) ([8cb4f51](https://github.com/Juargo/MoneyDiary/commit/8cb4f513d1e43127372dd4f4ebdadc4bc11cb6bf))
* **auth:** implement real GET /api/auth/google[/callback] handlers ([2940a51](https://github.com/Juargo/MoneyDiary/commit/2940a5158ca35b1a2c22a6a3368f023acc657c20))
* **auth:** mount disabled Google-login stub, close 401-fallthrough gap ([76badd3](https://github.com/Juargo/MoneyDiary/commit/76badd3c848b9782fd9494de6c86b3ea3dd8e3f5))
* **auth:** real Google OIDC endpoints — initiate + callback (slice C2) ([ae50887](https://github.com/Juargo/MoneyDiary/commit/ae508874a28ae337b3e878e7e2735190a1fc0e61))
* bootstrap release-please for independent versioning — Slice B/4 of versioning-release-automation ([6da550b](https://github.com/Juargo/MoneyDiary/commit/6da550b16daa3ae74d36e01fc13ad4e77b383880))
* **composition:** add boot guard for Google auth mobile activation drift ([3259c7a](https://github.com/Juargo/MoneyDiary/commit/3259c7a4a5fc78e377873ec10ca8ab64ed99e0b7))
* **composition:** assemble Google auth mobile graph (crearAuthGoogleMobile) ([62e4748](https://github.com/Juargo/MoneyDiary/commit/62e47485294e4fea8f08d0eee60f47b15e6184c4))
* **config:** add GOOGLE_CLIENT_ID_ANDROID activation gate (AUTH-22) ([08e79f6](https://github.com/Juargo/MoneyDiary/commit/08e79f6457dd51bb3faa6a390249fd410b985f9f))
* fix the demo Sec-Fetch guard through the web proxy ([94477f2](https://github.com/Juargo/MoneyDiary/commit/94477f2fc8683a71a67bda23bd1be069bcdb4b05))
* **http-express:** add POST /api/auth/google/token endpoint ([2aa68e4](https://github.com/Juargo/MoneyDiary/commit/2aa68e4e5425ff478afe9e96c245a36b39b1b105))
* **http-express:** compute googleLoginMobileEnabled independently (AC-10) ([09224f1](https://github.com/Juargo/MoneyDiary/commit/09224f1a05243594b09adf6151a79c5a3da6618e))
* **http-express:** mount POST /api/auth/google/token and document it ([d68fe23](https://github.com/Juargo/MoneyDiary/commit/d68fe237166a396906db61f2e1cc56e07536ad37))
* **oidc:** add GoogleIdTokenVerifier adapter for mobile id_token verification ([892301f](https://github.com/Juargo/MoneyDiary/commit/892301fd465efee50400277e89e534b525bbac5b))
* **repo:** bootstrap release-please config and seed 0.1.0 versions ([d1bae4c](https://github.com/Juargo/MoneyDiary/commit/d1bae4c9a64136f4248ec7106c3aad3adcc6df32))
* show the API version in the web (CORS + cross-origin /version) ([8c7a28f](https://github.com/Juargo/MoneyDiary/commit/8c7a28fe7a63c32bd4ff1d39a1d694f8e77a1f17))
* US-005 duplicate detection — response DTO & web banner (PR 3/3) ([c78834b](https://github.com/Juargo/MoneyDiary/commit/c78834bdda8c6cbd4e5da9f11355872a0db20cc3))


### Bug Fixes

* **api:** anchor LOCALHOST_PATTERN regex to close dev/test bypass (ADR-029) ([89f3b84](https://github.com/Juargo/MoneyDiary/commit/89f3b84ef590294a2956a4d874d13c4e3f198090))
* **api:** bump multer to 2.2.0 (ADR-021 burn-down) ([19d8007](https://github.com/Juargo/MoneyDiary/commit/19d8007ddf6502187685b130f51b662e51c6ce10))
* **api:** bump multer to 2.2.0 to patch GHSA-72gw-mp4g-v24j (ADR-021 burn-down) ([8341d0a](https://github.com/Juargo/MoneyDiary/commit/8341d0a619114c563ede6f425601276c57ed1bb7))
* **api:** cargar .d.ts ambient en ts-node (files:true) para que pnpm api start arranque en dev ([85201e9](https://github.com/Juargo/MoneyDiary/commit/85201e901d276c0636f374a5d4143aecd7a6192e))
* **api:** encrypt descripcion in the demo seeder ([#204](https://github.com/Juargo/MoneyDiary/issues/204)) ([f61c6ee](https://github.com/Juargo/MoneyDiary/commit/f61c6ee46805eafa48d455b27943c33ed88f0120))
* **api:** encrypt descripcion in the demo seeder ([#204](https://github.com/Juargo/MoneyDiary/issues/204)) ([5fa147f](https://github.com/Juargo/MoneyDiary/commit/5fa147f2634f829e8c4238c5ae495aa662e6cf5a))
* **api:** gate eliminar-ingesta delete to PROCESADA explicitly (US-004) ([8438c08](https://github.com/Juargo/MoneyDiary/commit/8438c08b141a1f0eb1c3f88f38fc5c8e91370687))
* **api:** harden construirClaveDuplicado against malformed money strings (US-005) ([c700e15](https://github.com/Juargo/MoneyDiary/commit/c700e154c02619076422d005775fc4d4ea73ff07))
* **api:** pin Ingesta.account onDelete to Restrict to stop migration drift ([d82435b](https://github.com/Juargo/MoneyDiary/commit/d82435b3e5faaf184f5feb0bc0425e55c9ae0f58))
* **api:** pin Ingesta.account onDelete to Restrict to stop migration drift ([d8a257a](https://github.com/Juargo/MoneyDiary/commit/d8a257a31b4db2241e3aa32cd8e1cc019d3736b8))
* **api:** redact Set-Cookie header from response logs ([775a330](https://github.com/Juargo/MoneyDiary/commit/775a330ab01c3ed0e7b4a0752329e88590ecb937))
* **api:** redact Set-Cookie header from response logs ([fcc6c5f](https://github.com/Juargo/MoneyDiary/commit/fcc6c5fd142fd2479f0de382cb6a445d43654be0))
* **api:** redact x-api-key in request logs ([71be3ce](https://github.com/Juargo/MoneyDiary/commit/71be3ce5ebf112d9faa0e39118ebbc67520a81ee))
* **api:** reduce backfill batch size + --batch-size flag (US-034 backfill) ([90906f0](https://github.com/Juargo/MoneyDiary/commit/90906f0277b3e932769720d4850f51b98f2904e8))
* **api:** reduce backfill batch size and add --batch-size flag (US-034) ([fd5aed8](https://github.com/Juargo/MoneyDiary/commit/fd5aed86a3c2998549b080652cc24d46bc10ca6b))
* **api:** restore trust proxy — IP rate limiters resolve real client IP behind Render ([93e010d](https://github.com/Juargo/MoneyDiary/commit/93e010da778eeae7ea33e833919f687f1064749d))
* **api:** self-provision BucketPresupuesto en la migración de backfill (fresh-DB safe) ([e9795cb](https://github.com/Juargo/MoneyDiary/commit/e9795cbed211e086640817da3bcbe7bd48aff834))
* **api:** self-provision BucketPresupuesto in backfill-categoria migration ([c974323](https://github.com/Juargo/MoneyDiary/commit/c974323cc26d88c1d859efa7e2cdfca794777c3a))
* **api:** self-provision GOOGLE_* env in auth-google-callback int-spec ([8d2f9e5](https://github.com/Juargo/MoneyDiary/commit/8d2f9e57a4d8f154d7d5f2b038ceaafd4469b205))
* **api:** set trust proxy for the Render reverse proxy hop ([33bcafb](https://github.com/Juargo/MoneyDiary/commit/33bcafb65013d89e9d71fed0f4a17d0de49a70a9))
* **api:** thread userId through demo seed and cleanup (US-004) ([f6401ff](https://github.com/Juargo/MoneyDiary/commit/f6401fff5db78d70ee9cc07e276b8eecdf9c63dc))
* **auth:** bound OIDC discovery+token exchange with explicit timeout, assert PKCE/state/nonce wiring ([77360e1](https://github.com/Juargo/MoneyDiary/commit/77360e1ccb7db80b04a3f8405df34c9e0072ebcd))
* **auth:** fail-fast with actionable message on malformed GOOGLE_REDIRECT_URI ([7d461b3](https://github.com/Juargo/MoneyDiary/commit/7d461b30f5b3c711d2c9dc4c997c71b92e64451f))
* **auth:** redact code/state/id_token from request-logger query capture ([29b6844](https://github.com/Juargo/MoneyDiary/commit/29b68448c428dcf5ae117e3d35f93238ea8eec79))
* **config:** never echo GOOGLE_CLIENT_ID_ANDROID value in validation error ([5b62fb6](https://github.com/Juargo/MoneyDiary/commit/5b62fb620515dd34087d2b840d7a58a8e88eb103))
* **http-express:** reset google-token rate limit on successful login ([0e39d83](https://github.com/Juargo/MoneyDiary/commit/0e39d83ccf6abdbb564f1eaeb8c1098843ae5d02))
* **oidc:** bound JWKS fetch timeout in GoogleIdTokenVerifier default client ([a0382f1](https://github.com/Juargo/MoneyDiary/commit/a0382f1c7984167c1b0f5be43f240326df73ba28))
* **security:** patch nanoid, js-yaml and pdfjs-dist high advisories ([05b1baa](https://github.com/Juargo/MoneyDiary/commit/05b1baaccc56f72430b7d8d6ef632ff58b0429b6))
* **security:** patch nanoid, js-yaml and pdfjs-dist high advisories ([3475aa0](https://github.com/Juargo/MoneyDiary/commit/3475aa044a31b75fa730e5bbbc9947613c7e6e52))


### Refactors

* **api:** build LoginRateLimiter config from injected env (ADR-029) ([66cb4a7](https://github.com/Juargo/MoneyDiary/commit/66cb4a71c50049c63d5a24c60df95b1d23fc1944))
* **api:** CLI usa el composition root compartido (ADR-028 Slice 8a) ([9f5f0c4](https://github.com/Juargo/MoneyDiary/commit/9f5f0c4a4d1f37a20293e7001ee417a885ca83f3))
* **api:** collapse PersistTransactionsUseCase to a single write ([8c47457](https://github.com/Juargo/MoneyDiary/commit/8c4745739737c50f5a62956cadc90130c0bb245f))
* **api:** convert apiKeyMiddleware to a factory (ADR-029) ([f33a9c7](https://github.com/Juargo/MoneyDiary/commit/f33a9c72d26c4841ffd8953cb8c53be690acb58e))
* **api:** export SUPABASE_HOST_PATTERN for reuse in env validation (ADR-029) ([99bf31a](https://github.com/Juargo/MoneyDiary/commit/99bf31a462abc48adba9cb897c50d050c71b195d))
* **api:** extract refineByEnvironment as a named function (ADR-029) ([8ab3339](https://github.com/Juargo/MoneyDiary/commit/8ab3339b2763c0537aaad845fc70f6413a4f7f75))
* **api:** harden CORS Vary and preflight handling ([127516f](https://github.com/Juargo/MoneyDiary/commit/127516fca3f820b54f2933f889cdbec6d16780e5))
* **api:** inject env into createPrismaClient (ADR-029) ([fbb9f01](https://github.com/Juargo/MoneyDiary/commit/fbb9f017c32a41a0b893cfee247b2013bbaa9a24))
* **api:** narrow crearAuth's env param to LOGIN_RATELIMIT_* fields ([8722371](https://github.com/Juargo/MoneyDiary/commit/8722371a16772f608259551cd2a17389d6e20c65))
* **api:** proteger invariante de Transaccion con VO validado ([c814904](https://github.com/Juargo/MoneyDiary/commit/c81490428f4f56b3b1c7975c8381ce9d41e8dc86))
* **api:** proteger invariante de Transaccion con VO validado ([e5eb0b1](https://github.com/Juargo/MoneyDiary/commit/e5eb0b11d006ca583c8f8aefab9139f656d031cd))
* **api:** read points + wiring DI del env validado (ADR-029, Slices 1-5) ([426aced](https://github.com/Juargo/MoneyDiary/commit/426acedc6aeab0ea8114cb8a18c69e3941d0ae8b))
* **api:** remove legacy plaintext passthrough from decrypt() (US-036) ([63636aa](https://github.com/Juargo/MoneyDiary/commit/63636aadeb42eb20a77971a2addd360a038e8a07))
* **api:** remove legacy plaintext passthrough from decrypt() (US-036) ([5a68622](https://github.com/Juargo/MoneyDiary/commit/5a686221fef2804c5b3f71e98bc72e1b506d186b))
* **api:** rewrite PrismaIngestaRepository as a single atomic write ([11a8229](https://github.com/Juargo/MoneyDiary/commit/11a8229e43725d2bfaa092a7dc723eea4e61bb45))
* **api:** thread cookie Secure flag as a parameter (ADR-029) ([73d0844](https://github.com/Juargo/MoneyDiary/commit/73d08444deccb701eb21810e4905490408029708))
* **api:** unificar dinero del dominio a BigInt ([e8814d7](https://github.com/Juargo/MoneyDiary/commit/e8814d75ed36d1330b6942f372e6cf75bf181022))
* **api:** unificar dinero del dominio a BigInt ([5ad1f17](https://github.com/Juargo/MoneyDiary/commit/5ad1f17184a5a6be948e4747213879790ed164e9))
* **api:** wire loadEnv() through container/app/server boot (ADR-029) ([ca74609](https://github.com/Juargo/MoneyDiary/commit/ca7460905777c181263fd7acae96a11e32a5b0aa))
* **auth:** consolidate GOOGLE_REDIRECT_URI validation to avoid duplicate env error line ([97bead6](https://github.com/Juargo/MoneyDiary/commit/97bead671ec4be3047eb4877522c097822ec7410))
* **auth:** rename DemoRateLimiter to IpRateLimiter with keyPrefix ([ab580bf](https://github.com/Juargo/MoneyDiary/commit/ab580bf62f4ba45c7a488fbb712e3cf08c019c1a))
* **auth:** rename query-redaction middleware to English ([619e9cb](https://github.com/Juargo/MoneyDiary/commit/619e9cb54bcd6c4f4038502c2baf6524d3291ca0))
* **composition:** fold mobile activation assertion into sibling file ([e113471](https://github.com/Juargo/MoneyDiary/commit/e113471efe8c33562d1c7e407541d6814f594fb2))
* **http-express:** derive google-token 401 body from CredencialesInvalidasError ([d4985ad](https://github.com/Juargo/MoneyDiary/commit/d4985ad940c066cd6bef209c48d4d85a3fc014fe))


### Documentation

* **api:** add ENCRYPTION_KEY to the local test-db runbook ([d11df19](https://github.com/Juargo/MoneyDiary/commit/d11df19dbae9186ee2f7782c31bf9484a5a7e7ef))
* **api:** add ENCRYPTION_KEY to the local test-db runbook ([5d7d492](https://github.com/Juargo/MoneyDiary/commit/5d7d49220ee990b95cf34f7a202bf2432b1f5dae))
* **api:** add Google login mobile activation runbook ([2f92ea2](https://github.com/Juargo/MoneyDiary/commit/2f92ea23a07415a2eeccc88c67818e78ab2b0411))
* **api:** document SameSite=Lax and GOOGLE_REDIRECT_URI! invariants ([72ab48e](https://github.com/Juargo/MoneyDiary/commit/72ab48e7d2e5cf9c0930270ac1a7eef82d139c44))
* **api:** fix stale comment and Spanglish wording (US-004 review) ([56c7359](https://github.com/Juargo/MoneyDiary/commit/56c7359bb92a97a2fafb86101146fd8e6d95df6f))
* **api:** Google mobile activation runbook + ADR-035 amendment (slice D) ([c123dbe](https://github.com/Juargo/MoneyDiary/commit/c123dbe04ce0c4367fd12fdbb25010a4c28f0172))
* **api:** point client-ip trust-proxy comment at createApp, not main.ts ([c51e019](https://github.com/Juargo/MoneyDiary/commit/c51e019cfafea971787c9931508b7ebb4d8ffe39))
* **api:** reattach main() docstring after inserting parseBatchSizeArg ([a909115](https://github.com/Juargo/MoneyDiary/commit/a9091154d2ff3e8d8a70a4c71372c9818f5fc92c))
* **api:** register GET /api/auth/google[/callback] in OpenAPI (C2.6) ([0a10240](https://github.com/Juargo/MoneyDiary/commit/0a1024002bbfb9cc48c05e08e26c0d7d670c8da8))
* **auth:** register GET /api/auth/capabilities in the OpenAPI contract ([8b2f2cb](https://github.com/Juargo/MoneyDiary/commit/8b2f2cb087df25c473bf6eee1c167e3d581bd948))
* **openapi:** describe both capabilities flags for /api/auth/capabilities ([b6cd318](https://github.com/Juargo/MoneyDiary/commit/b6cd318c6712f8088862d469dec0e4036c3f77de))
