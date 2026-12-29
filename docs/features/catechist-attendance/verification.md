# Standard verification - Catechist attendance

Status: PASS

The feature-specific Standard decision remains in workflow.json. Business and Plan approvals were verified. The 34 paths in the implementation and test diff match the authorized plan.

The [test evidence](test-evidence.md) records criterion coverage and the exact successful commands on the frozen snapshot. Independent QA approved the new attendance Test Lock and five predecessor replacements. The [independent review](independent-review.md) passed for the same snapshot. The repository CRLF-aware diff check passed.

This verification used isolated SQL Server LocalDB databases. The release migration and principal grants are described in the API runbook.

```json workflow-closure
{
  "status": "pass",
  "blockers": [],
  "snapshot": [
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/AttendanceModel.cs",
      "sha256": "F7B9FE699E72E9559960A840CB62F8B86358A873150FDE354F61D2409DFA2BCD"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/AttendanceMonthStorage.cs",
      "sha256": "2AFDBB973219A030021568DF7EA658D8AAD5181BABCF85129A4C8CB866D3758F"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/CatechistAttendance/SqlCatechistAttendanceStore.cs",
      "sha256": "D4803FC0855000E66E13E2ECF68C0CFE1013C80B3C62D94797847AB84E2384E7"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/CatalogModel.cs",
      "sha256": "143C420AD09820123DC8533D03F132A31598C94B9AF9175622B937332B7591C7"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/SqlServerUnitOfWork.cs",
      "sha256": "D0BB3C18CEFCE4EB2404B5906666DAF98D4921C4E10047F846F65ED37B2FB8B8"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20261228000000_AddCatechistAttendance.cs",
      "sha256": "8C5446209D0C8293D02D1BF1CE76485D6634DCB2198935A86FF186F19FF0B7E1"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/20261228000000_AddCatechistAttendance.Designer.cs",
      "sha256": "349BB53E2AD0D2733C1D8F4C0F00A9018CCDDEC6D8773B01E8D99C186BE0B0EE"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Persistence/Migrations/CatalogDbContextModelSnapshot.cs",
      "sha256": "9FB61C63AB51D26E767A456D61B0FC80BBC9369A93E2F3DEF3C012412F5B581F"
    },
    {
      "path": "src/EYMManagement.Infrastructure/Catalog/LessonSchedules/SqlLessonScheduleStore.cs",
      "sha256": "CE0C689406A00326D936A1B20F2CC9BBB65076FA88EBAD2893FF99F04EC11A6C"
    },
    {
      "path": "src/EYMManagement.Infrastructure/DependencyInjection.cs",
      "sha256": "CFE215C45FD8609176A1C8CF347591DDCB7E3395BCBEAF2D929CDABA66BC6853"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/CatechistAttendance/CatechistAttendanceContracts.cs",
      "sha256": "360CEB60CC0D92C1BFD3FC56E50CF62A919B591E4A2A80DA6156CE58AE0A0A14"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/CatechistAttendance/CatechistAttendanceCommands.cs",
      "sha256": "F5672F18C439EAEDBF2A883623875F7DBD5CE744CB2B49CB87AECABAC1226A23"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/CatechistAttendance/CatechistAttendanceQueries.cs",
      "sha256": "FCBD2FE99130F897C5CD3E5431AC5F3E9E6E247A9260F32A60F68647E6CCCD9D"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/CatechistAttendance/AttendanceMonth.cs",
      "sha256": "B083EF77ABA0C369EA4B79470ECBE289062070D71ED911AF43C7C53470415842"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/CatechistAttendance/AttendanceTimeRules.cs",
      "sha256": "A6B33606097B581F81541EF504403D51D91C531651C7DD3F09AC55183D7C930C"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/CatalogVietnamTime.cs",
      "sha256": "9873D3F81EC6427C999E7733CE8130C52D54471B92ED3C421E136BAF6692C674"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleContracts.cs",
      "sha256": "02E39062E73C35FEC5760448E2A65709DB7F95F13A101B0894D91B2109F0720D"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/LessonSchedules/LessonScheduleWriter.cs",
      "sha256": "1A62A070C29AEE7DE11F2F66F0CAA519F6AB1818C07D924AE5BE39F3387DB631"
    },
    {
      "path": "src/EYMManagement.Application/Catalog/Catechists/DeleteCatechist.cs",
      "sha256": "9CA909122EE59E69355E4D358CF22175A448562FE8A2B03A59EB5E3ABF7B9BAF"
    },
    {
      "path": "src/EYMManagement.Application/Access/CatalogPermissionKeys.cs",
      "sha256": "5ED3FEEDA22247A2F92D851586E58498C6A12C602C1728F3FD99FBCA6DCF84FF"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/CatechistAttendance/CatechistAttendanceEndpoints.cs",
      "sha256": "9E80A1323979A7364013C6401523FCAC125EF7F491F160300250E049C0C3D8F2"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/CatechistAttendance/CatechistAttendanceRequests.cs",
      "sha256": "C5310F30037BD587008A97BF29945876455C0614BC157A624A480BDDE5424A37"
    },
    {
      "path": "src/EYMManagement.Api/Catalog/CatalogEndpoints.cs",
      "sha256": "EF2B63E3292D143EF159771BA5C2667BD531FBE3DD2AFAB11BA6FD4A4E7FD75C"
    },
    {
      "path": "src/EYMManagement.Api/Errors/CatalogProblemHandler.cs",
      "sha256": "59AABF8D1863A85215B466C6136FAB0C33ADA73E228C7AD2F4E14424CAED0604"
    },
    {
      "path": "src/EYMManagement.Api/README.md",
      "sha256": "4B640C1B604D057399373C5867CACB8579C66F1A0E742128F03778187871FC8E"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendanceContractTests.cs",
      "sha256": "666BD573D3AC7B7F8A7914B844BE5BCB063CE81DDA3FE480A81CFC0696DF758C"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendancePersistenceTests.cs",
      "sha256": "7AF560856CADDC98B49946549D477623032A5838602C86F49A1A6037270F5095"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CatechistAttendance/AttendanceConcurrencyTests.cs",
      "sha256": "E7A0964576E623AE422B712C03FB16280D6E43DDCE3CA153D43DFD0746B23DAF"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/ChildrenAndCatechistsPersistenceTests.cs",
      "sha256": "C18A8B39BFAE80999A40F40FF644946129D641D4E387BABAFC9F9B70BB3A7191"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/PersistenceTests.cs",
      "sha256": "FA4FE469407F8AB502E5921524E44EE42869D46A70C5F0B29E689DAFE7BFCAC7"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/AccessMigrationTests.cs",
      "sha256": "36EDD2DB865434AE85E6F4B5B6818D50CCA35C634466ADAEACD29C637E11E295"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/Children/Import/ChildExcelPermissionTests.cs",
      "sha256": "D32E2AA675E2F2942E3CDD47C55F4B25F41E2F85904E5EC6E4ABEBB0F424A355"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/Acceptance/CatechistClassroomExcel/PermissionTests.cs",
      "sha256": "699A83B845562DCDB7E2ECD404218C41E0FDFBC6B5B121D3E11F5D26AE089902"
    },
    {
      "path": "tests/EYMManagement.Api.LessonScheduling.Tests/LessonSchedulePersistenceTests.cs",
      "sha256": "1168484965A7772A27AF61F5D36A15B253638807713AF19EA6BFB687A7711D59"
    }
  ],
  "artifacts": [
    {
      "path": "docs/features/catechist-attendance/spec.business.en.md",
      "sha256": "26F0479785150DAEB701F08D863092DE46F0451343CAAE877583FFE53D2BF9AA"
    },
    {
      "path": "docs/features/catechist-attendance/spec.technical.en.md",
      "sha256": "008B620D69327585F9AC242DDBA538DB4F9CAED636E12B32F3AA84DE8AF769F4"
    },
    {
      "path": "docs/features/catechist-attendance/plan.en.md",
      "sha256": "C0F2F5994F33043D0B625DA8B56AF4E8D9387012DEF0437609B9DFC17FA120B7"
    },
    {
      "path": "Directory.Build.props",
      "sha256": "153C033462CECFE3BA1448E9D1968831CF2C0A4F5D7D4EF9191F1A3CE16F0929"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/WebAccess/AccessMeTests.cs",
      "sha256": "3CB25B829BD6B7F6637A2A653B2C0F41D6EFEA7AB8CF16E389BEFC5AC2EB7C03"
    },
    {
      "path": "tests/EYMManagement.Api.Tests/WebAccess/AccessAdminReadTests.cs",
      "sha256": "9AB0E8398FC2DF88C254EF829F5D5724EA5AF69A994A31132B26BF0BE0D89AEB"
    }
  ],
  "test": {
    "command": "dotnet test tests/EYMManagement.Api.Tests/EYMManagement.Api.Tests.csproj --artifacts-path .artifacts",
    "exitCode": 0,
    "evidence": {
      "path": "docs/features/catechist-attendance/test-evidence.md",
      "sha256": "F8F2B32C3A0341475DD8C6DCFD28218041E8E257F59394701355542F70828EE5"
    }
  },
  "review": {
    "status": "pass",
    "author": "/root",
    "reviewer": "/root/standard_attendance_review",
    "evidence": {
      "path": "docs/features/catechist-attendance/independent-review.md",
      "sha256": "86EEC91BFE2546C935295A11F73445535CC190A8DCFCD1C4B5F669DCC1E25668"
    }
  }
}
```
