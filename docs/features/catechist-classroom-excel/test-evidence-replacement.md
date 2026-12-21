# Test evidence replacement — Catechist and Classroom Excel

Hard Stage 6 candidate prepared by /root/test_author in the isolated codex/catechist-classroom-excel worktree. Source base revision d17d2bea2b97c97ebeb03c07d05c10e688de2995. Prior red evidence and approved lock contents are preserved. The previous candidate digest was FAF6257ED5A5DC30A6D337F92E2E02B3F06093C5BFD1B6914A1FFD36C79B6FBC.

## Reason and expected behavior

- AC-05, AC-09 and TC-04/05. An entirely blank row is ignored. The prior theory expected a failure for such a row. Its replacement checks missing surname on one populated row and missing given name and birth date on another populated row. Each case retains the valid sibling, retains the required 422 validation response and checks no record is saved. The separate gap-row case continues to exercise blank-row handling.
- AC-13 and TC-06. The existing confirmation assertion correctly observed 409 when the controlled clock advanced past the workbook proof deadline while confirmation waited for the writer gate. The same clock also expires the fixture bearer before the final readback. Re-authenticate using that clock after the existing 409 assertion so readback tests state and receipts with a current credential. Clock, gate, confirmation and record/receipt assertions remain in place.
- Only the following two executable test files changed since the saved candidate. This correction did not change production files.

| Test path | Prior SHA-256 | Candidate SHA-256 |
| --- | --- | --- |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/CatechistImportTests.cs | 0E9F0BF37228222628A4E8BFB76496960D47DF64390DD16C9945C37CEF48BD12 | 8DD9102C56DBEF887AEF9E4F928649E675B7326D8550AC74EE94F069F8836F1A |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ImportConcurrencyTests.cs | E5F455E802D267D4F7A6C8075F3CFA0DCC3CDEA546995B43385EF75F39C482A9 | A6D8885AF4313CE2FCDD8B7EF4E61B74462A22C70351C848347B53A6A44F6A67 |

## Targeted run

~~~powershell
dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts --filter 'FullyQualifiedName~EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.'
~~~

Previous integrated execution selected 42 cases, with 40 passed and 2 failed for the fixture issues above. This candidate compiled and executed 43 selected cases with exit code 0, 43 passed and 0 failed or skipped in 25 seconds. The command ran against the existing isolated implementation. This is Test replacement evidence and does not attest to later implementation verification or Converge. No full API or predecessor suite ran.

## Tested file snapshot

| Authorized path | SHA-256 |
| --- | --- |
| src/EYMManagement.Api/Catalog/CatalogEndpoints.cs | F4921998C331A2727E27867A85CC12B0DDFF670F2E1B44CCEEA8502094A98334 |
| src/EYMManagement.Api/Catalog/Children/Import/ImportEndpoints.cs | FA3D9D381EC9EC7CA85FD041DA8273330E510302656DA8AB5DF5F75B8585302B |
| src/EYMManagement.Api/Catalog/Workbook/CatalogWorkbookExportEndpoints.cs | 2BB7A276B72CEAF2DDF798553855BE9A40BB5BC1C99A73B8E7A5CC86EF6FEF55 |
| src/EYMManagement.Api/Catalog/Workbook/CatalogWorkbookImportEndpoints.cs | 58DC680DC0D216956E569F1C927BFE50041AA17057CCC205F576BF87B809ACD2 |
| src/EYMManagement.Api/Program.cs | F6FB69DFEE5F636379A07A9AEC7A4F1231D532E76E0D89022A7B0CDDB4707252 |
| src/EYMManagement.Api/README.md | 8A3C3FFC5C01FAE3885D80F57AD9E292550B61729496165B866ABD664D1BC97E |
| src/EYMManagement.Application/Access/CatalogPermissionKeys.cs | 693CF1990EC3D5C32D691D693FE623C62B6CBAAFF469B80990D690A78AA9BB5B |
| src/EYMManagement.Application/Catalog/Catechists/Import/CatechistWorkbookImportPlanner.cs | E3C66660C439BC8DA2AAB25F93E3C8EDCFD88B83A0EC6363AF28081844AECD56 |
| src/EYMManagement.Application/Catalog/Children/Import/ChildImportPlanner.cs | DA902EC148598538444D1B138953868FFF98ACD18906237C33E369F0C8C6A70C |
| src/EYMManagement.Application/Catalog/Classrooms/Import/ClassroomWorkbookImportPlanner.cs | 09776087DC1567672E974DC3FDD3E51C11A3CD83A1C2ED0C21489D4D5B03241E |
| src/EYMManagement.Application/Catalog/Workbook/Export/WorkbookExportContracts.cs | C09E3C1270893D8B50EB1BA054C390F817CF658CDCBFBB35E653C29CFFD6664B |
| src/EYMManagement.Application/Catalog/Workbook/Import/CatalogWorkbookImport.cs | 9F203BD1F4528D30D83D3043CBB406A3C43AF74966999217EC9EFA5F5BE8FC02 |
| src/EYMManagement.Application/Catalog/Workbook/Import/WorkbookCellDates.cs | EA04B1DDDF170FCD25D3DEE45EE87091A3A39A87652E4734CAB5979037CA0D40 |
| src/EYMManagement.Application/Catalog/Workbook/Import/WorkbookImportContracts.cs | 2DDE8F7DDA9B647C3A021B22721CCB36FA5DBF7E19328BA1B4F64187A626CBF8 |
| src/EYMManagement.Application/Catalog/Workbook/Import/WorkbookImportKeys.cs | 63B648D65CC4C4601AAA81C026229DE479E439E3B51F2F0A79CB8B310F01B99E |
| src/EYMManagement.Application/Catalog/Workbook/WorkbookTemplates.cs | 46A464B23D44DB78C6F7B28CD024A007CE1258056AF80A8C79AF277B433A9C9A |
| src/EYMManagement.Application/DependencyInjection.cs | 807E4B1A24FE35D0B3999FB7D857642EFB3CB1E5903B21A3F17865D122B066BC |
| src/EYMManagement.Infrastructure/Catalog/Catechists/Export/CatechistWorkbookExportReader.cs | 3EDCE1DA7CE9BFFEF691EEF33722E0674DB45B5FCA361912E74A6300EC03AA04 |
| src/EYMManagement.Infrastructure/Catalog/Catechists/Export/Templates/export-template-v1.xsd | 6C02BCB41ADAF92A4A084F632F875BC14B1E31802A5C588F9817CFEDE02DA14D |
| src/EYMManagement.Infrastructure/Catalog/Catechists/Export/Templates/names.xml | FCFEB2A6657F9FE102406E5BB3A35EB50D5A8A4513A83118763CC7ACC4EAEC51 |
| src/EYMManagement.Infrastructure/Catalog/Catechists/Export/Templates/roster.xml | C3739509CF3CF4BD848FD9DB6A7C65875438EDDD80FB45A1168A1F74956A4922 |
| src/EYMManagement.Infrastructure/Catalog/Catechists/Import/CatechistWorkbookImportStore.cs | F0343515857828802D92E6220BB4A1EA595358ABF55A776366456ECA4E2D8C1A |
| src/EYMManagement.Infrastructure/Catalog/Catechists/Import/Templates/basic.xml | F3E3A42020F4FB8EA07DBE2F2F99BBA8267802FBE62DC1312588B343642E223E |
| src/EYMManagement.Infrastructure/Catalog/Catechists/Import/Templates/import-template-v1.xsd | 353BCA2702CE3CB7BC180089FF0E22D19F7014D59817DF7E8FDD1EB6D5524F41 |
| src/EYMManagement.Infrastructure/Catalog/Catechists/Import/Templates/roster.xml | 3E3A4C01AC79334CBFF1E680DB31E4FBC272B6ADC4897A9F0AE611EE73631DBF |
| src/EYMManagement.Infrastructure/Catalog/Children/Export/ChildExportWorkbookWriter.cs | 5F3B1ADB80859EE46A08FF2DD986F52556D778E469AB7C415206F1BED0BE10A9 |
| src/EYMManagement.Infrastructure/Catalog/Children/Import/ChildImportBlankWriter.cs | 0D073EBE33903991BA6F3C8617FBED1DF1E85554E4F3752A44EC336336CAD59E |
| src/EYMManagement.Infrastructure/Catalog/Children/Import/ChildImportWorkbookReader.cs | 740B8B3BC2501EF4236E6704BA4FF73CED906F6B20B27305BAEA840CCE8C2FAC |
| src/EYMManagement.Infrastructure/Catalog/Classrooms/Export/ClassroomWorkbookExportReader.cs | C1E7C3591E91C82AC07D59185EC3991F1B0C6F3AC3743496CAFD00CDA9B25FD7 |
| src/EYMManagement.Infrastructure/Catalog/Classrooms/Export/Templates/directory.xml | 3092AD263A00C968ABD455CA2C9DA7B7D397E28EF49F866D161649EBFDAEAD9F |
| src/EYMManagement.Infrastructure/Catalog/Classrooms/Export/Templates/export-template-v1.xsd | 6C02BCB41ADAF92A4A084F632F875BC14B1E31802A5C588F9817CFEDE02DA14D |
| src/EYMManagement.Infrastructure/Catalog/Classrooms/Export/Templates/roster.xml | 6E26707BDD24A84EBBF2D2E056A8745C3137698CCED9E62E31A2FE3B28990CDE |
| src/EYMManagement.Infrastructure/Catalog/Classrooms/Import/ClassroomWorkbookImportStore.cs | E73D1E8BCDE91696FEC53E7D3A49B3749F8E7E20E3E83D8F7A0DA3DA677B4177 |
| src/EYMManagement.Infrastructure/Catalog/Classrooms/Import/Templates/basic.xml | A38738ECD570488221EF777224CAC38B2C40EF5F18433AF940317B464FC6C6DA |
| src/EYMManagement.Infrastructure/Catalog/Classrooms/Import/Templates/import-template-v1.xsd | 353BCA2702CE3CB7BC180089FF0E22D19F7014D59817DF7E8FDD1EB6D5524F41 |
| src/EYMManagement.Infrastructure/Catalog/Classrooms/Import/Templates/roster.xml | DFAE7C1FB0E7A9330F1C72B88B79B1E872E9BDF8726D22650DF0410085810B19 |
| src/EYMManagement.Infrastructure/Catalog/Workbook/Import/CatalogImportPreviewProtector.cs | 30E0065A1DDA80712FC316FD8740F4963AFD04ECAA44AE17910BEBACEFD2E6BA |
| src/EYMManagement.Infrastructure/Catalog/Workbook/Import/CatalogImportReceiptStore.cs | 52D5EC00FBC8C96C453901D1440F46A715B47727F3039FF0FDF39312446F390C |
| src/EYMManagement.Infrastructure/Catalog/Workbook/PublishedWorkbookTemplates.cs | DDB8273EF9856861B5ABB911F772F3C34939DEE1096F0C1EE5C7E8101A402CAD |
| src/EYMManagement.Infrastructure/Catalog/Workbook/WorkbookSheetReader.cs | B0F553E648D6DEB7534FA008A45DFAF45AC15B1EF843BB14FBB64B84C129D884 |
| src/EYMManagement.Infrastructure/Catalog/Workbook/WorkbookSheetWriter.cs | B57BCD5EBB833454D199D13AF4F1C243D46A4C28B459380C9CAD7E41DB82048C |
| src/EYMManagement.Infrastructure/DependencyInjection.cs | 614133D70ACD55159567ED3337A1CE87043AF4FD21E5EC852F0FE275AF3855CF |
| src/EYMManagement.Infrastructure/EYMManagement.Infrastructure.csproj | 8FB5F75C0DFEBFDC7708ECC1C797737C2B79545EF8CB7CF756BFE19626798CDE |
| src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs | 245AD80C4CD8026312EA99C34F520D7AC9FFC14428A3F326E01185525837484F |
| src/EYMManagement.Infrastructure/Persistence/Migrations/20261220000000_AddCatalogExcelImportReceipts.Designer.cs | 0F573A49F0C4D9103DC3DE3DB8E853F3188EB05C44121A06FEF53D31594A03D0 |
| src/EYMManagement.Infrastructure/Persistence/Migrations/20261220000000_AddCatalogExcelImportReceipts.cs | 5399BEF51D483162CCBED9E53322430AEF3BF55649E4ACC01B19630F70501244 |
| src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs | 971186D5A6E2B22F18EC5752AC45FA49A190930424DB9C690AD9FDC370FC0D1A |
| tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs | E9F74459FD8F27D0F51FCF0EF5CF2BC06C117734E838C33C94FFB72BE8A355EA |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/CatechistImportTests.cs | 8DD9102C56DBEF887AEF9E4F928649E675B7326D8550AC74EE94F069F8836F1A |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ClassroomImportTests.cs | 5778CC135E797E1F93EE7DF0270EAB95560C1F1FA1F63A0523F0DCABEFD27190 |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ExportTests.cs | 754826F1ADD9AB73F9549E34B87E491DFFE7FC2CE6ADD5D06986588917A38E4A |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/ImportConcurrencyTests.cs | A6D8885AF4313CE2FCDD8B7EF4E61B74462A22C70351C848347B53A6A44F6A67 |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/MigrationTests.cs | 384F3219EB6AF3D6D6C1B2778DF3007780828D2807B26888586E7A5CF493E606 |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs | 6A2A49CCED5ADCBFE5DB71036832AB4404B135F66D3EE93CAD18677C27A85C1B |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/TemplateTransportTests.cs | E6B05704FB1B2ED9D73F8CA18930EA4778C208C16F4C4B352B19ED34D97C3C2F |
| tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/WorkbookFixture.cs | E64AFF6A193D086A3E646CEBA88A993AE8F139AAABF4B4541572AB10EB7D08D3 |
| tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelMigrationTests.cs | 75B84BE217E22F3118E03044A9E6FAF12C4E8F50CAB53B05DE15C576F365AF81 |
| tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs | 74B584D295841B095FCD38D5AE4A93482B0A83B836117B9575C0CA82CA0642CC |
| tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs | C466FB2924B34D48F76A44ACCA7978DB9400C37158E2C5E0C4077EDA8E6A3FF7 |
| tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs | 9CD985C404811E346E7003172CB7B2EFB46F86B1BAC88253E4486FD7CD6E2D19 |
| tests/EYMManagement.Api.Tests/Acceptance/SqlServerConfigurationTests.cs | 894414DE893F7BB650CE19F4BFDE013B8267EB9F375B4F10A946409C7B3B13C8 |

Local runner output .artifacts/catechist-classroom-excel-test-replacement.log (SHA-256 4CCEA19F15FE3F93AA24841F59A1E8F020D4FA47E18C18849E46665534ABB829).
