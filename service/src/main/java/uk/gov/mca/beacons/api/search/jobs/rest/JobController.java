package uk.gov.mca.beacons.api.search.jobs.rest;

import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.batch.core.launch.JobExecutionNotRunningException;
import org.springframework.batch.core.launch.NoSuchJobExecutionException;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import uk.gov.mca.beacons.api.exceptions.ResourceNotFoundException;
import uk.gov.mca.beacons.api.search.jobs.JobService;

@RestController
@RequestMapping("/spring-api/search/job")
@Tag(name = "Job Controller")
@ConditionalOnProperty(
  name = "opensearch.enabled",
  havingValue = "true",
  matchIfMissing = true
)
public class JobController {

  private final JobService jobService;

  public JobController(JobService jobService) {
    this.jobService = jobService;
  }

  @PostMapping("/reindexSearch")
  public ResponseEntity<JobAcceptanceDTO> reindexSearch() throws Exception {
    Long jobExecutionId = jobService.startReindexSearchJobAsync();
    JobAcceptanceDTO jobAcceptanceDTO = JobAcceptanceDTO.builder()
      .location("/spring-api/search/job/reindexSearch/" + jobExecutionId)
      .build();

    return ResponseEntity.accepted().body(jobAcceptanceDTO);
  }

  @GetMapping("reindexSearch/{id}")
  public ResponseEntity<JobOutputDTO> getReindexSearchOutput(
    @PathVariable("id") Long jobExecutionId
  ) {
    JobOutputDTO jobOutputDTO = JobOutputDTO.builder()
      .status(jobService.getJobStatus(jobExecutionId))
      .build();
    return ResponseEntity.ok().body(jobOutputDTO);
  }

  @DeleteMapping("{id}")
  public ResponseEntity<Void> cancelJob(
    @PathVariable("id") Long jobExecutionId
  ) {
    try {
      jobService.cancel(jobExecutionId);
    } catch (NoSuchJobExecutionException e) {
      throw new ResourceNotFoundException();
    } catch (JobExecutionNotRunningException e) {
      // The job has been found but is not deletable; no further information is to be supplied.
      // See https://developer.mozilla.org/en-US/docs/Web/HTTP/Methods/DELETE
      return ResponseEntity.noContent().build();
    }

    return ResponseEntity.accepted().build();
  }
}
