# Implementation evidence for Converge round 2

Protected candidate: .artifacts/frontend-operations-followup-after-round-2-final. See tested-paths-round-2.json. The immediately preceding reviewed state is .artifacts/frontend-operations-followup-after-final with tested-paths.json.

CV-01 closes attendance dialogs when the required grant is lost. CV-02 invalidates classroom labels across changes in access authority and requires fresh verification for affected actions. CV-03 keeps affected writes unavailable after an unconfirmed write until a recovery read succeeds. The locked targeted Playwright run passed all seven regression cases.

The first full run found a duplicate initial enrollment request under React Strict Mode. The final candidate keeps the page read shared across Strict Mode remounts and retains session-level cancellation. Three targeted Playwright cases passed three times each after this correction.

```json workflow-closure
{
    "snapshot":  [
                     {
                         "path":  "src/EYMManagement.Web/src/components/ui/select-field.tsx",
                         "sha256":  "C34319903DEB4901151AD48F6AB586B115A54086A2BA5F14A79F334FDDA11B53"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/AcademicYearDetailDialog.tsx",
                         "sha256":  "6A3F63D60963EF94182C25ABF98792EF35F31897B1889AA53D87AA5B272E9D52"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/AcademicYearEditorDialog.tsx",
                         "sha256":  "D5CCE50476815A8310DF7C2657CDE628259D08042A7A42E9D4E7AB6AD2DA124E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/AcademicYearsWorkspace.tsx",
                         "sha256":  "EFB7F2733EF9FC754F2BFEA7B0F1E667E75EB51972DE7820BDFF51EC0C862475"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsDemoService.ts",
                         "sha256":  "2D6930F6FD4589BA907706CECB372F38DD5E2751A5384861356468981A57C246"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsListQuery.ts",
                         "sha256":  "F74A474B0221D280396C831BC3421C9B42B2636EC613ED7AE06B6FBBA56EC6FF"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsLiveService.ts",
                         "sha256":  "4163C3366EEF3F8F15BA11D80AE8C0CFD726B07CE6267A3D5D63BDD68A34DAA3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsQueryKeys.ts",
                         "sha256":  "A80C10BC27FFBCCB6416A63927ED6B58D7F78C9F159FE292D3AAD1E2560BB993"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsSchema.ts",
                         "sha256":  "0FB73D6777A05CF0E01261563C1BBCC0C9352E4BB02B0098F77B6EB1E3659231"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/academicYearsTypes.ts",
                         "sha256":  "4C7358F9A8D3EBD45FB1EF52B4D238B2C8E35D6B8E9835FCB616478C50DAFA0F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/index.ts",
                         "sha256":  "7E43BBE3610770370DF2AA79ACBC65DDB1CBE184D33E71F6A79A65AB829C65E4"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/academic-years/useAcademicYearsController.ts",
                         "sha256":  "E456C2FFA3AE83897F73B34042BE09327B2CB12AA558F78ED085EA873564811C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/AccessBoundary.tsx",
                         "sha256":  "454057F08546D9E1B3E2252F40FD98E1D22A7225C5756E306C3C624EA7A0CA16"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/AccessProvider.tsx",
                         "sha256":  "FF46DD082E10615B0B0EF63B35FA152187F9390ADB61A6C1E4BCA6F5138793E7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/AccountCatechistDialog.tsx",
                         "sha256":  "23414AE6ED75C85845318CD3CA59E12466B26962DEB4CD076266DFD00F8CC2AD"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/AccountCreateDialog.tsx",
                         "sha256":  "00C2C7B1083FEEFAA72EA07789D8FAABCD2BFD548D5383CBF439B94778EBFB92"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/AccountsWorkspace.tsx",
                         "sha256":  "5755287162587DD2DEC91A360F83F229BCA4C8F8E127B9ED854CAA77192F36DA"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/AssignRoleDialog.tsx",
                         "sha256":  "015F2B18A1EDDE4D7D2ADBF9FD83502C4A615BAD2F55B56CF46D3AB707674185"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/LoginPage.tsx",
                         "sha256":  "60F539AA6587167790D2B2F0FEADF6974B4B907819DA3984B14C6293AF39D0DF"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/ResetPasswordDialog.tsx",
                         "sha256":  "D7A625024EF661D16400D7D0BFC96D7BDFEB1D0B00C90BF484447525BA24734C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/RoleCreateDialog.tsx",
                         "sha256":  "B22688777711D1FFCE206CBEF87729307E87A0E095E800DF1639FA3B37FC12ED"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/RolePermissionsPanel.tsx",
                         "sha256":  "A06F1D62164735EFEEAED5D4E0E8762778BBCB85AADE90640758B8C58BE932CD"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/RolesWorkspace.tsx",
                         "sha256":  "1726960FF64A288CD8238B4D188550E9AC3250DD3EACE3910BD53C56CD1F4105"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/accessSchema.ts",
                         "sha256":  "31D488C9C2A71FC853827DF50414BF90F3D494BF5FC61A4BB210BDAD5922D27B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/accessService.ts",
                         "sha256":  "1ADEF62273A9CA8DF7C8D848285DD762F57526485B4A6889442B1A3A8324AE53"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/accessSession.ts",
                         "sha256":  "607C2BF7C2E55932E51A3904C954E86C4B3C97F7E7AA9901D34E0DC774129E4B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/accessTypes.ts",
                         "sha256":  "5AA926D1EFA56255DE4FB716768911650B6120204041DFFA7EBC9A35256A174D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/accountLinkGuard.ts",
                         "sha256":  "FE3DD2768A2D9EAB014EAA10CC66FFD03A1B87DA8F7A1B4204D72CE40CE78389"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/browserSessionCoordinator.ts",
                         "sha256":  "B7CD609F1FB8AE948CB7346927AB409FB0B0DCE20246F43C65B21B63E37DB992"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/index.ts",
                         "sha256":  "388EAAFA0F117683502258A0B1ADCC2E759C5097204FA9BFE9DEF6A5C4F8DC32"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/access/permissions.ts",
                         "sha256":  "17A959CD3ABE5E127258415E5E79A1DAADF86F272A7BC97959FCD56C3E3D27BD"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleDetailDialog.tsx",
                         "sha256":  "C560FC97693C9A5F944FD46A183EB28B5C91FB8C5325FF2ACB22446BC9E1BA79"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceScheduleEditorDialog.tsx",
                         "sha256":  "057B1BA8FF857E4955763B302B47E59F78ABA2DA6FC92D17316E3F39304B1C8E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/AttendanceSchedulesWorkspace.tsx",
                         "sha256":  "C0B912E8A1EBFAE3A319BAF7BF506096E46E59CE8E6BC3AE6E4AA3BAE39B62E7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/LessonOccurrenceEditorDialog.tsx",
                         "sha256":  "44031089B97594E129C208C535833E4198BFFD0860D9AC3CC1F972DEDD5D8774"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleListQuery.ts",
                         "sha256":  "79FFD76224F49A4D7E5D903A1DCE6CB56099617F744CAF547F8194AD71D6614D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleQueryKeys.ts",
                         "sha256":  "007D327B37B215D0AE0B319F5C706701A773786BF9A92CE7350EF7CE9C38F6C5"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleSchema.ts",
                         "sha256":  "09D4843C930BCAA3F953F8F4515470CF0FB4CD82A7F22D52BA7819552462DF2F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceScheduleTypes.ts",
                         "sha256":  "BB5B3B6F8DB092AA9A42826B738A0B758C5AD57DA6F39C9E902AC484BAC01452"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesDemoService.ts",
                         "sha256":  "39D8199533D608F44D56E0AED834FEE99A13B2E426153C520084CAB79CDDFDB2"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/attendanceSchedulesLiveService.ts",
                         "sha256":  "8953F092F5091973205A0B950FAD840D387B9F1C84682A8C15B3F68073E95082"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/index.ts",
                         "sha256":  "6C956A9198262BEE198D0E4F538DCB26AAD27144ABD326A28A16C89563B4A5A5"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/scheduleRecurrence.ts",
                         "sha256":  "06FE1915B90FA044EA4A8CA60C066B4D102C3285557E575358B48BE0DA36DF33"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/attendance-schedules/useAttendanceSchedulesController.ts",
                         "sha256":  "03E471C7DC142C5AB2B6C41B35EDF0A125779BA6DAC895E1C8CF712505E8DA22"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentEditorDialog.tsx",
                         "sha256":  "6DA41F1B47F7866556E644ED16902E135EB1A851551400648573A14665F2E522"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/CatechistAssignmentsWorkspace.tsx",
                         "sha256":  "6A0619D9754D31D170F66645166B2ADA97794BECD85034FE601170D93D1BD973"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentListQuery.ts",
                         "sha256":  "26BA3E287F8182B1FA6F0BE6DC1CFF342731D25A421397F2429F8FC09029D22A"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentQueryKeys.ts",
                         "sha256":  "B9384F2C1D635635AC1FD4AE806B67DD36FD307A7011BB2F955222BF063314C3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentSchema.ts",
                         "sha256":  "E5B101FE5B3D2D4CD3F45D2E6287AE69076FF957A0D57BF6B3948A8F896D31A3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentTypes.ts",
                         "sha256":  "0830EB58A42DA033D3B81C66BD082A450AD1E71D8202276A7BB64BCB057F55A8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentsDemoService.ts",
                         "sha256":  "B557FF5355BEEC3561E1CB17F41DAC0FDC7DA9ADC8F194FB74FEB698558453A7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/catechistAssignmentsLiveService.ts",
                         "sha256":  "9D63403D03945C6336A5C856CC4D33EDD510F536549DC17AAE73EE5FC5C0BB80"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/index.ts",
                         "sha256":  "60D6EF487D887F5D34642CEBD79493B9271CF402B736BC4E15F203EC739FC79E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-assignments/useCatechistAssignmentsController.ts",
                         "sha256":  "3812C5E6644523581379D03F8F102A396A99A4A89CA5F988C85D59BEED74A865"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceEditorDialog.tsx",
                         "sha256":  "AE1598DDF4732C9995355FD76F1002561F4C85023399AF7BEC2B6B450B56FCD0"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-attendance/CatechistAttendanceWorkspace.tsx",
                         "sha256":  "1F7C32DBAAC68C7B79959DCC862AC610B3F9641EA42665340129A42544760533"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-attendance/catechistAttendanceQuery.ts",
                         "sha256":  "94D3334E5EF8353302573350DF9FD6FFC408D7746A701C51911FF14239F68CCF"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-attendance/catechistAttendanceService.ts",
                         "sha256":  "CEB7FDC6A38A797BB4AFA55F541E4C3F61411308FF4BC64945CEBF12B76C27EC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-attendance/catechistAttendanceTime.ts",
                         "sha256":  "ACCCADA0157DEBD241E23DEBC79954375C99F864BF6F6350C656032681C577D1"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechist-attendance/index.ts",
                         "sha256":  "CDDCD22171FB650A3E7575292A963FF9E86612877B66F5EF5AFCF9FCD9FE1AA8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/CatechistEditorDialog.tsx",
                         "sha256":  "2984A0F1EEEF122AAD6E998063751F19FB1B9338BEC287FDC3A229C5BE215F14"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/CatechistImportDialog.tsx",
                         "sha256":  "03ADDA035A5029B112770F8DCF461B9565FD91824C9C698AB4CCE6AE82E0A1EC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/CatechistsWorkspace.tsx",
                         "sha256":  "7601EDBCE501568E84AF5C0C488AA10D8D4234961A61A45F06D0BCC2E06B4DF5"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsDemoService.ts",
                         "sha256":  "44314AD8AD867E6CE63050EE231EE703686AED785302FBAE81DA41EEA6EC3224"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsListQuery.ts",
                         "sha256":  "50176EEB7BFB71E6578389D2FCEEF4D24B8B49C5BCD5BD9363BC213B3471D031"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsLiveService.ts",
                         "sha256":  "41CE22CDC0AB8566C74F328EA8EC0AFC368A97BCBB9BA7110CB16906E5F417A8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsQueryKeys.ts",
                         "sha256":  "335B9A6641EF675FD5BFD50A8A0BFD75DAE1EE01CA881C8BAA2DBD16B80600F6"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsSchema.ts",
                         "sha256":  "A3C6A23B865F067D643BC0B63D046E3F7F6DE9B73187C89781ADBB2C7AA3FDDD"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/catechistsTypes.ts",
                         "sha256":  "1F560070876C2629E6A4BB5B850C8ED07D5BEAB21CC1F1FDEC7790318C5D9F1B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/index.ts",
                         "sha256":  "A558867A3439ABE586CAF1D3A945AB69F49EC9ACA6821D5720AB233636B9A5A0"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/catechists/useCatechistsController.ts",
                         "sha256":  "AAFE5873C158832C2DCF37CBB9ECF9094296D650FC50C9B4D6094C4175C3CC89"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/child-enrollments/ChildEnrollmentsPanel.tsx",
                         "sha256":  "D14EA381493F669FE6269A8C1141138B4968683751817CFFB0A661A509862F57"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/child-enrollments/childEnrollmentsService.ts",
                         "sha256":  "095F400DC460AE4AF9ED2C826A7EC60001EE1431A19EE66BE3F05EC6DAF00268"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/child-enrollments/index.ts",
                         "sha256":  "08E139172395F319E210B8C1EAD4CC9764114C812CD155553E5AEAA7AB26A22F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/child-enrollments/useChildEnrollments.ts",
                         "sha256":  "BC45FF8C13E90AD2B27F73AE8A696F9C80CB6975865C3DA1675FA1EAEF2510B9"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/ChildDateFilters.tsx",
                         "sha256":  "B14788A658322486C9C59F1D584FA81E65D52A1E126CB34930A088AEDE026182"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/ChildDetailDialog.tsx",
                         "sha256":  "50BF4E3CACD8B1C9675B285B6204880F6449B704E69B16B5717DC54697B86981"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/ChildEditorDialog.tsx",
                         "sha256":  "ACE13F1F705B7466664D09157073B6B0D26B31EC1166AA68ACB1BA767581D146"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/ChildImportDialog.tsx",
                         "sha256":  "1F7913321C0B3AE80A26F4837CD5A80F76258FFB9B9E7F5065C887AFF9874152"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/ChildrenWorkspace.tsx",
                         "sha256":  "C1FFA68424A5E78360A3F6F9BE46CB18F5C207B1523347E5A5AE435120EA0D9B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/childrenContractService.ts",
                         "sha256":  "548A1FBE3E6921B5ADC0D69D2A7EE12EACB732D3C5533349080807242F5E98BE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/childrenDemoService.ts",
                         "sha256":  "1B5BF7F4F896A499FC53B75614CF9EC01E191C989E2B43583C3BE2EA1AF34CB7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/childrenListQuery.ts",
                         "sha256":  "B97C362D2049B3E330DD545F24FC2A840E5E1C7B2561FE301A4D3C6B5E827328"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/childrenLiveService.ts",
                         "sha256":  "96B5FD0637B580BAD37C16D96113EF29361FF818256222321996C1AD1DFF95F4"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/childrenQueryKeys.ts",
                         "sha256":  "84ADAA88963D3D8CBD0347C02E71E698EE518EE6C0CA7CA54A09247AFB0ABDA3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/childrenSchema.ts",
                         "sha256":  "75BCAE5FA297EB8771662FF0E2445484FD73798725B7B7B8889E59869073D0A5"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/childrenTypes.ts",
                         "sha256":  "DCD2443C71FBD310EC921208D1D89DD6DEEA4900E533CD796AE68FA9E9C80E91"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/index.ts",
                         "sha256":  "8E8D39C7219F9529133C92B60A349D5682234E3C38C7244EAFD3CCDF299A9E0D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/children/useChildrenController.ts",
                         "sha256":  "8E9BDBE59ECA2657ADF73433DD60E76747EA4BAF87181B9E063E7D64BDABE581"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/ClassroomDetailDialog.tsx",
                         "sha256":  "85D24266D40305B267C70536E2384B7768518C0F1AED3B188C693FDE29C8C4CB"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/ClassroomEditorDialog.tsx",
                         "sha256":  "EC9D5E42BC2BE7E76E3BD1D568BC21147B419403DBC08ABA273E3DD8402EF482"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/ClassroomImportDialog.tsx",
                         "sha256":  "2DD47BB51C2EA6DBD235EE321AE484C804711BB47CC2E0A0A1DE5FB7595D492D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/ClassroomsWorkspace.tsx",
                         "sha256":  "38855D292913A52BD723561301D7B7F87CA75167A5BCB750DF01611632733A0E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsDemoService.ts",
                         "sha256":  "7FACF1272B8033A7AEAE80A9DE0D4D9CC024C44EEBACF33384ADE7724D797A53"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsListQuery.ts",
                         "sha256":  "7451763D67D855FB1E8FD90362882A1D8FFBA8A69D8721FFC167E49B824B7CA8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsLiveService.ts",
                         "sha256":  "B8D08051A6FBEF9031655159C343CEED91F26E2709EBB94B0F4710D249332010"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsQueryKeys.ts",
                         "sha256":  "9C3EF2DAF70C37B16C02E715BD5872AA6B541772E9AF37C039717D2866C189AB"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsSchema.ts",
                         "sha256":  "C9474EB16070F721780D7963D4F83AAEA4D0ED4554E41440BBB2D2DEF46D9141"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/classroomsTypes.ts",
                         "sha256":  "D896F42F0C310D7F3398A3E49ADFF31329B592AEDB4C49E0DFD2AB86D1414FF7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/index.ts",
                         "sha256":  "B37B9C9742A6A63A3BC6CF5EDBBD5EA717D15C6FEA693CA6CD6239F303C91798"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/classrooms/useClassroomsController.ts",
                         "sha256":  "FD26200C437E008BE4BFBD4491522F67F57CCABEC534CDFDFFB0F5BE8CEE805D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/dashboard/DashboardWidgets.tsx",
                         "sha256":  "D2783C782FC48F2AC3F6F4839A4C7F2E007E2D20EE9878B64B0160CC2FF24E88"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/dashboard/DashboardWorkspace.tsx",
                         "sha256":  "50FEF01390B23E7C70D4ABE73738D27E52E0DD3B95210B88A15C25CEC82E9331"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/dashboard/index.ts",
                         "sha256":  "919AC0C4A731E747177B18E3B728FAEC6E2A214EF265C566FC6045F7AD584FD3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/DivisionDetailDialog.tsx",
                         "sha256":  "4EDC90086E2F90C937E7B2C728FC918F53DC8E523D46E5A0FF6B601797646DB6"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/DivisionEditorDialog.tsx",
                         "sha256":  "9BBD12420B239E19B3B36260DB6DB19BD13986A1381D16033F410D3DE3DB8DEB"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/DivisionsWorkspace.tsx",
                         "sha256":  "84AA6397EE8C17CF68AF97EE4281F1AEFF7073C403CE059232E028187BAA91D7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/divisionListQuery.ts",
                         "sha256":  "CA5224147C387889B4A2384D97D8D4BEF7580EEDD5BAD43E5E87CAFB23A091CC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/divisionQueryKeys.ts",
                         "sha256":  "C25DA0B1B2EA428A159360B976FEDF2A63438F29BD5D20711F8F1F0CC25DF72C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/divisionSchema.ts",
                         "sha256":  "9FA27351BF1D0FEF99C8058BE660FEED77C3A27F4AF1E6F8D79C2482A4BD914E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/divisionTypes.ts",
                         "sha256":  "8628521DD38B6D11CDE4F0B4222FC9D876573292F0B649CBDBCFB165DF573238"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/divisionsDemoService.ts",
                         "sha256":  "AF4558D3B43E63B89546B18F5BA7B7CD69125C4E5A06668CC6F10C6DCB322628"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/divisionsLiveService.ts",
                         "sha256":  "FE42CA28FF01D22219BF13521BEB80748BB80B3F3F9CF416C48745A832CE4E2C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/index.ts",
                         "sha256":  "CB22B5DC704814DEA85658F4950B909C8F8CF962313B07DBE524B2A17B81B56E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/features/divisions/useDivisionsController.ts",
                         "sha256":  "F3EB8F9DB6B45CEFB6D4F4FB1F68180593EEB7F88569A3492D503FCF93D3DD9D"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/hooks/usePagedOptions.ts",
                         "sha256":  "AE0677B436E01D3966EBFA94C35FFC80BCF7A8079989E51A0F80F51332AA5FF7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/CatechistAttendancePage.tsx",
                         "sha256":  "25BA47B136FED67FE807970406139FE06D9F957B871F971CD3AA5395B9194C9C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/DashboardPage.tsx",
                         "sha256":  "A56269ED3930DC57D5CBB4F6E6E5FF43681934FADFA4AB5EFEE4A8BFF0BDB6DC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/pages/DesignSystemPage.tsx",
                         "sha256":  "6B7CCE69E56DF16AD93440F146C61B26FC07C2D7C57BDA811A9DFE13FD99643F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/routes/index.tsx",
                         "sha256":  "0E3FE3909EBAF2AC0EBF09497F3D1320EE1E356635877127440BB4A6BB9AA3F8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/src/services/http.ts",
                         "sha256":  "C0D673B09588C70E4E2A3B0A031B95A3F1C9CB2F0BBDA456A465A78376A42B7F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/academic-years-workspace.test.tsx",
                         "sha256":  "0A95B9662EFA0915880483F2E8D6DD3026B4209D32EC930D3D4D320B363D1419"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/admin-accounts.test.tsx",
                         "sha256":  "3BFA4C7C4F2C9D0F25E0B1F45806372BAFF0B7543E2B3F8A8A55F9FC486B900C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/admin-roles.test.tsx",
                         "sha256":  "4BE29FD902A50A2C19B7DBDBFBD280824EF2FAFAEF0D8D0757270239A08FE5C7"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/attendance-schedules-workspace.test.tsx",
                         "sha256":  "1764505E7A0AB1C7C66075A1E3D0624C59B9ECDC1173549F72604E5286DD532C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/catechist-assignments-workspace.test.tsx",
                         "sha256":  "4EE4997DE19D35843FA94B7E8D2EF118A4BA0F0EC0024107BE5D248B2BA5D36B"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/catechist-attendance-workspace.test.tsx",
                         "sha256":  null
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/catechists-workspace.test.tsx",
                         "sha256":  "5998CDF9F5D674AE0E1D599602340846B4CEA440088F7B6F847CAE73E3E4024F"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/child-enrollments.test.tsx",
                         "sha256":  null
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/children-workspace.test.tsx",
                         "sha256":  "75239AE91B7A0D7D8F91BB122C51F587E0EA48B9AEE5107C7D623AC47E4FABD3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/classrooms-workspace.test.tsx",
                         "sha256":  "161AA2EFC4E55691519883B339523DEF19653986A0E07558AA046875D2BD1695"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/dashboard.test.tsx",
                         "sha256":  "0E09CE07D401B9BBD9D8160293CDF7D927CB9CA252B8A2E42AA705EDB09931C8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/divisions-workspace.test.tsx",
                         "sha256":  "BFFE2E197F6291189C1FD9C5213717A53A4DEBA38A90AC5A1484A834406A89CE"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/component/select-field.test.tsx",
                         "sha256":  "D426F0215BB1947839F232E9E843EAD94B6BE00750C5DCA1AA7ECEF8AD066768"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/academic-years.spec.ts",
                         "sha256":  "BB016413B0D1F97097B320E6F99EE0FFF223D43DE3B214FE644AE7E08464C739"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/access-admin.spec.ts",
                         "sha256":  "99F0560DF2AC9986B3C8AC83661F09C30BC8AD1AF204A344CB52BA1A31B2C2E6"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/access-auth.spec.ts",
                         "sha256":  "DB5C316373ECF452B6CBD53B49B0455FCCCF1645F5A42AD95CD103E5D913578C"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/access-permissions.spec.ts",
                         "sha256":  "622709196AE1081259AB0D13E7B8FABC69398D88C819184B3E77BA463B7196C9"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/access-redirect.spec.ts",
                         "sha256":  "F2A94480991F7F7ED20C6FBCABBDBA6CFE7A6107CD0CE537E3399BB61D75B3A5"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/attendance-schedules.spec.ts",
                         "sha256":  "E133A05A3696250027A0B3654254B1625990784F48905A1E1025E36BACC48733"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/catechist-assignments.spec.ts",
                         "sha256":  "A6FEE7D9922036F52C05B047E1596AFF68552E7DA4B718F798715582F1398F98"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/catechist-attendance.spec.ts",
                         "sha256":  "9A11950ED1FD238B7025D895D34C154877BA8FB56915E8343685FDED81B61EC8"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/catechists.spec.ts",
                         "sha256":  "7D69E927B98DFF443E46EB219C86BDF227C62CFCCCC5FAE264CE54CE20A264CC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/child-enrollments.spec.ts",
                         "sha256":  "7519CF465D77F396F1BB1BE441E004CCD66E4C6EAAF45029620E22F44FF2D696"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/children.spec.ts",
                         "sha256":  "8418E54AC88E4A2869779681CC0D6685344D1F64AB8676719CB2B40DE2D906B5"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/classrooms.spec.ts",
                         "sha256":  "9CAFCBFD66C8B2B9418CEFA746859176F70A63BF23C027BD9590566F72A2A932"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/dashboard.spec.ts",
                         "sha256":  "EC7949EB5F753F602D13616E1FC693BE663267D71082D2FA36C11049026388CC"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/divisions.spec.ts",
                         "sha256":  "55C3CB6BF90B5DDD00E8C07428C83722432FB113FD1A7FD67BDB76F15EAF7AB9"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/frontend-operations-followup.spec.ts",
                         "sha256":  "CB646568118C7A07B7EE5BF60CD27F87908F3D9A070CF8E22FF1B53FB8C44B4A"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/navigation.spec.ts",
                         "sha256":  "F26D46B47A35468275163E2F346D0449F9E2F1BCD82054E31309E391F054EAC6"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/showcase.spec.ts",
                         "sha256":  "5199749940BBA7286BE51A605AB7D2D530D3286941B7AEA1791E3C55AB2857FB"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/e2e/year-read-scope.spec.ts",
                         "sha256":  "EDD13896E973F09271A155AE11588F85AC4D53A5521E6B594D801977CF8453A3"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/fixtures/attendanceSchedulesApi.ts",
                         "sha256":  "940DB5C840F753EB0567A35C662B9AE2D3D252104256B8FDB568622F0E583B8E"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/fixtures/browser.ts",
                         "sha256":  "A4BA1ED91164FA15DE0543EFB96986936CB5A0C0890C50058BF0B363C9F80DA6"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/fixtures/render.tsx",
                         "sha256":  "8F8EA0903B0CA268CD48542DCE67CED67D7FFA100B4CF68D40546AB9E00386BB"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/unit/access-service.test.ts",
                         "sha256":  "01EAF520F9E57E2BBCC2B77373C8F7B45C8CC9F8A6C2A4171CB7B9287FEA1936"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/unit/access-session.test.ts",
                         "sha256":  "702B106839FF7D3DFA487D967DC71EEB9A775D658BC2DF0B79B868E6CD0EE2EF"
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/unit/catechist-attendance.test.ts",
                         "sha256":  null
                     },
                     {
                         "path":  "src/EYMManagement.Web/tests/unit/year-read-scope.test.ts",
                         "sha256":  "C6CA0D880DF0930339B8DC75C0581542F14A30DD46254FD8397ABDE6C85E8843"
                     },
                     {
                         "path":  "workflow.project.json",
                         "sha256":  "42092B163763F2D07220548A0EE4858E0806C89E94F155D17B0B9379F2B8396C"
                     }
                 ]
}
```

## Executed checks

Workflow-Snapshot-SHA256: BED0DF41CE6043AC393CDAB4E839EB9097006C07E7EE7DDC8FA320C4C5A791AD

- pnpm --dir src/EYMManagement.Web test:acceptance exited 0. All 139 Vitest cases and all 122 Playwright cases passed. Full output: .artifacts/frontend-operations-followup-after-round-2-final/acceptance.log. SHA-256: 3EC3769E3A2C35648E0AEAC9BFC142B483D6576C6B1418F56B34878AA69C6544.
- The typecheck, lint, build, test:production, and api:check commands exited 0 against the same candidate. The production browser case passed and all 118 generated API files matched. Full output: .artifacts/frontend-operations-followup-after-round-2-final/supplemental.log. SHA-256: 60F62BEC68884457FF515E872BB117B2188732FF5153DEBC5EB1264FEDEA84DD.
- CheckApprovals and CheckTestLock passed. The scoped whitespace check passed with CRLF recognized as a line ending.
