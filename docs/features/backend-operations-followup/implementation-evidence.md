# Implementation evidence — Backend operations follow-up

Hard Stage 7. The path list comes from the Tasks scope. The base revision is c3edcd8cf895a61779c38ad77019b5781fa9eb3d.

```json workflow-closure
{
  "snapshot": [
    {
      "path": "scripts/verify-backend-operations.mjs",
      "sha256": "5B5197E4D9AD779896EFD7485ACD04B9318927E387829C7D3831C55B9C1C1494"
    },
    {
      "path": "src/EYMManagement.Api/Access/AccessEndpoints.cs",
      "sha256": "4F9573948664BFF82E14DF34BD377B0E04D00DF7D511B5BD1F4B92645E41A1EF"
    },
    {
      "path": "src/EYMManagement.Api/Access/AccessRequests.cs",
      "sha256": "8B40B4D6126C119DE39F25F2B95C7FED7F53DC3DDB139A0D4E14222FF369C568"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/CatalogEndpoints.cs",
      "sha256": "B4BC818D6F9E02EA11D67A1E3473C7F258C8F6CB88543DABB805F00FCCAB67E2"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/ChildEnrollments/ChildEnrollmentEndpoints.cs",
      "sha256": "BFE5585AB94DA2F7F653F24A0B4614ED330D23954C8125635A19F3B8FF8B9145"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/ChildEnrollments/ChildEnrollmentRequests.cs",
      "sha256": "151118F66800126A91CFD63F341D1C819BCA2BD33E5B4A2387C4882A2950F0B0"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleEndpoints.cs",
      "sha256": "468AF3CAEA98E0D55AB7EA005E5D86FA4FC72D112E7E936C86F0EF3F5148C8A1"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/LessonSchedules/LessonScheduleRequests.cs",
      "sha256": "5AECD89A460F70F000B5D805F421A133225CF14FFE07F4F0DD70AD325A7E2B47"
    },
    {
      "path": "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
      "sha256": "4815C29A252A333F02D4202695BAD81DCB279E25A58A18A6D7383327A76B6383"
    },
    {
      "path": "src/EYMManagement.Api/Program.cs",
      "sha256": "AC94585B868433AAB0CB5024F876DC06F42396661D7F0E4F41DA03C136F6B1F2"
    },
    {
      "path": "src/EYMManagement.Application/Access/AccessContracts.cs",
      "sha256": "4718520FD5BBFA5D66AD6BD49C4899C8CF8DFEBA125525C6D515746A00DABF48"
    },
    {
      "path": "src/EYMManagement.Application/Access/AccessUseCases.cs",
      "sha256": "8A1C4A8448121196E7AD68274DAA4183D9442108304BF736BF59D519E5BE8D13"
    },
    {
      "path": "src/EYMManagement.Application/Access/CatalogPermissionKeys.cs",
      "sha256": "876621D510FE33CA4372BEA8EBE2A408C7CAB159A335DE7BEAE9159EB00E8851"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/ChildEnrollments/ChildEnrollmentCommands.cs",
      "sha256": "07743675E6D2A99C3A35E524286FC9665EE39E35F04206A033957DDD88156AC5"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/ChildEnrollments/ChildEnrollmentContracts.cs",
      "sha256": "E1A3F1FE5D7ED043F366BD217805617BF82538EAC1CB6EBE52BAF191A5BF7488"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/ChildEnrollments/ChildEnrollmentQueries.cs",
      "sha256": "4EF641990E8D807BEDB1901AB395ED9D3EB90567417D92824E5C2C4728A29781"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Children/BulkDeleteChildren.cs",
      "sha256": "FAABAAE7C917CC0BC864DE16C6C6DCBA7BDFF71A27B13E4F27D7226A4334C265"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Children/DeleteChild.cs",
      "sha256": "BB8FD135D3C71AB7DA5230F41D8A3C064A4E052FE8C5162B071F61A6438AD85B"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Classrooms/BulkDeleteClassrooms.cs",
      "sha256": "989D50C4A530E239AB855944A3BEE08076C909DC3D87AB5120000788130E15E9"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Classrooms/DeleteClassroom.cs",
      "sha256": "EAE8930394C99F18EE453ED6777ECE6A7B739C045A56016C5D8A7FB26997F3CC"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleCommands.cs",
      "sha256": "E2004E2BFA6D237E4A2655A26F3EF4B0FFB3EBBE8B6CFF979540C8555FE7CF00"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
      "sha256": "EC98D10F7332109D2321D751352BC544B7904E80615156B138C491C32FC0B149"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs",
      "sha256": "E13860DDF01D7C2BF2E157C0D46A8D38E8FE3BD16949028C10E594B073F10D07"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/QrAttendance/QrAttendanceWindow.cs",
      "sha256": "338D707906BB81D46BE4C7E36B561F93B580A3F98501939A6EF271BFB350D370"
    },
    {
      "path": "src/EYMManagement.Domain/Catalog/ChildEnrollments/ChildEnrollment.cs",
      "sha256": "9A69249BC6F63C75D37E59B57062EF4E1832FA5F82118952E15E08E257DE75EB"
    },
    {
      "path": "src/EYMManagement.Domain/Catalog/ChildEnrollments/ChildEnrollmentHistory.cs",
      "sha256": "AD890AC04096F3FB7B6DAD62F4BE036EF07EE4742AC356C949581C8FCBDD7296"
    },
    {
      "path": "src/EYMManagement.Domain/Catalog/LessonSchedules/LessonScheduleLesson.cs",
      "sha256": "6FFFD637A03110ACD6A8C0FAE2BF24AF76F1A304544E130B6A2B7D523851BF13"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Access/AccessAccountStore.cs",
      "sha256": "FF5E89E1B49526D7CEE6BEA04106C669B05F2F10CB458B9DDC03E0FA65137521"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Access/AccessPolicyReader.cs",
      "sha256": "966BB901F8A3DBDF9DC6C4A2F634FEABB0E8C5077EF95A985F38CE3C42D0266A"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Access/AccessRoleStore.cs",
      "sha256": "D6F092C0C4B97974DE4ECFB33057545CAF9DA493184F29ED19FACC7D976C0344"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
      "sha256": "7002AA2DAAF17831A53954BFA3F82CF02E0CC8F1AF32888A41A0F49BAF8290BB"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/QrAttendance/SqlQrAttendanceReader.cs",
      "sha256": "538F1F7B4B64D6EAA8B213C6F9165CF05EFAE9C9CF80C2380C0CC82D7E80C71F"
    },
    {
      "path": "src/EYMManagement.Infrastructure/DependencyInjection.cs",
      "sha256": "80CDDB30D8324D4FCD882C77DDB402F66D93114945E3C64DD7B00C35F55FF1D3"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs",
      "sha256": "2F6F9800DCA3387331AC6804D3833F0A6FD587835DCB8781022A6D43290517E7"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20261230000000_AddChildEnrollments.Designer.cs",
      "sha256": "5D7B0DAC0B03799F15FE7E2B19554094EBBBDB358C6F711126542A582F84C045"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20261230000000_AddChildEnrollments.cs",
      "sha256": "23BF427986357B24303DE0964FC585EDBAE6055E9070BBC00AA78F5D433974F1"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
      "sha256": "470906F0FA967FD759FFDDD71036C7DEC6072636BA22A6717959BAE10CBE4BDD"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs",
      "sha256": "20EAB764814E11B53322CFA5FDFE6BA72498FC64894D981E374B50BB8C6703D4"
    },
    {
      "path": "src/EYMManagement.Web/openapi/v1.json",
      "sha256": "E58F40637910B6D0466A4FFB7C05FAACEFADFE67E7A2BBAE76BA011159ACD927"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/access/access.ts",
      "sha256": "3CFD583B091DCD8E8780550E3C95A68909478592B6634A98C6760F2E3DD64FC9"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/child-enrollments/child-enrollments.ts",
      "sha256": "411659B923F4165C93041C54F92C14012A59D358F9B689E90BBEA83FF5F484CB"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/index.ts",
      "sha256": "48E4CFE5E5FD6D036E1ADAAD8F4E7FC58760B48EA27BF0320FFB228022F47026"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/lesson-schedules/lesson-schedules.ts",
      "sha256": "B28BCEC20754DDDDCD65BC558BB297B3EE999F41F588B3184B34F412CE5ED1FF"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/childEnrollmentDto.ts",
      "sha256": "18C82ABFF83FBB6CFEB0992994E53D14DD8332DCA334EE64E8C618011580E3A9"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/pageFilteredOfChildEnrollmentDto.ts",
      "sha256": "E4109F0088E3A82A4ABCD3538801544E2181F159EC3BF94E845E3906ED552C17"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/childEnrollmentTransferBody.ts",
      "sha256": "1777B7ED14192726EB4BF5A2433D52AE6F0A871FE4F5481981DD756A72FEEE81"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/getApiCatalogChildEnrollmentsParams.ts",
      "sha256": "3B622D3C0836F486AC5D483F67C2FECCB7B1CF541409A774210E6F5D26781B4B"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/index.ts",
      "sha256": "1EF884FFA12669A3E9F67ED951C3F6891F1E6CBAA5D3D092528AAF52566D0F86"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/lessonOccurrenceUpdateBody.ts",
      "sha256": "11715C596FC231178284357E05C90EF11D41F2CAC911F5D1BB335DC5C570A7F4"
    },
    {
      "path": "src/EYMManagement.Web/src/services/generated/models/resetPasswordBody.ts",
      "sha256": "F92BA45039D4E6E2D8491575D5EB990A3A19AF3CA9E85E75BFFEE032A6BA73FE"
    },
    {
      "path": "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
      "sha256": "C7EDF5E978ECFCA10343DD4B8E24FE5B4CA033ED7B8F5BED69C458EFCC49A247"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs",
      "sha256": "DD3A9EA0D6FD80D973EF1ACBA9C7F52B6396EB28DBDC640E272C0AA7A7F7D04E"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/BackendOperations/AccessLifecycleTests.cs",
      "sha256": "4A534B741F8E5D545EC5C0D691560B52443FFD692E38E96C8BDD5923F7EBCCF5"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/BackendOperations/BackendOperationsOpenApiTests.cs",
      "sha256": "F167D1F0E67156CD0EEAC0405543F46A1DF490C2FB6654D1F033E383ADB4EB1B"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/BackendOperations/ChildEnrollmentTests.cs",
      "sha256": "E6389DC9748018D0000DB5FE54E19EFFB6D20B0DCFCD4A0F26A5AF1213A6116A"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/BackendOperations/LessonOccurrenceTests.cs",
      "sha256": "A91A6731D2CB9F9DA6EE270040917B753519395554E05BBA3BAD78676C8616E3"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendancePersistenceTests.cs",
      "sha256": "42D70B431EE0654E1D7F70AD961C7D4142A0FA147982DC07224E7FDC6CD75E3C"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs",
      "sha256": "2D51D7D84A7FDA07498F28ADBE3EB8F3142526B8326C9169F59812C0D1B77793"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs",
      "sha256": "B558356C0423EAC614D1009482F5433D6D3DF948ADCA14906F08C50F34292705"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
      "sha256": "1ECB569BC2B9EF80FE813CC8D47DF16DC0630414F1EE1657925FFAA7E9CC035C"
    }
  ]
}
```

## Verified results

- CheckApprovals and CheckTestLock passed. CheckTestLock ran on both sides of the locked test command. SHA-256 comparison confirmed every authorized path stayed identical through that run.
- The exact locked command ran against isolated SQL Server LocalDB. Output is in test-output.md. Cases cover AC-01 to AC-10 and TC-01 to TC-07, including migration of existing data, credential and session changes, enrollment transfer rollback and authorization, and schedule/attendance races.
- Six existing regression suite runs cover access and JWT enforcement, session lifecycle, session replacement, year scope, catalog pagination and bulk deletion, scheduling, and QR attendance. Filter and output are in regression-output.md.
- The API build had 0 errors and 0 warnings. EF Core reported no pending model changes. The additive script from 20261229000000_AddCatechistQrCodes to 20261230000000_AddChildEnrollments generated successfully.
- The isolated Development OpenAPI export and check passed. A semantic comparison identified nine added operations and five added schemas. Existing operations and schemas matched the pre-change snapshot. The real web package generator verified 118 generated files, and TypeScript checking passed.
- Scoped Git diff whitespace check passed with core.whitespace=cr-at-eol. Verified the six pre-existing web paths against their original byte hashes. The only scope path adjustment is the staged Orval output filename recorded in Tasks and the baseline.
- The baseline and tested snapshot record before and after hashes for the six existing tests updated for the additive migration and permission vocabulary. Historical locks that include those files retain their original hashes and approval records.
